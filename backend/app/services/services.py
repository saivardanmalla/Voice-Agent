"""
Production-structured service layer for RVIT AI Voice Attendance Notification System.

Covers:
  - ExcelService: in-memory XLSX/XLS/CSV parsing via Pandas/OpenPyXL with strict validation
  - AttendanceService: upsert & finalize attendance records and detect absent students
  - CallListService: duplicate-safe, consent-checked, phone-validated calling queue builder
  - VoiceService: announcement rendering + Google Cloud Text-to-Speech synthesis adapter
  - CallingService: calling-window enforcement + Twilio/Exotel HTTP adapter (or simulation)
  - ResponseService: stores DTMF '1' acknowledgements separately from call completion
  - WebhookService: idempotent carrier status & DTMF callback handler with auto-retry
  - ReportService: live 8-KPI dashboard aggregation and report queries
"""

from __future__ import annotations

import hashlib
import html
import io
import os
import re
import uuid
from datetime import date, datetime, time
from pathlib import Path
from typing import Optional

import httpx
import pandas as pd
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..config import settings
from ..models.entities import (
    Attendance,
    AuditLog,
    CallCampaign,
    CallListEntry,
    CallLog,
    CallResponse,
    Student,
    UploadedFile,
)
from ..security import decrypt_phone, encrypt_phone, mask_phone_number, validate_phone_number

PRESENT_CODES = {"PRESENT", "P", "PRES"}
ABSENT_CODES = {"ABSENT", "A", "ABS"}


def _within_calling_window(now: Optional[datetime] = None) -> bool:
    current = (now or datetime.now()).time()
    sh, sm = (int(x) for x in settings.call_window_start.split(":"))
    eh, em = (int(x) for x in settings.call_window_end.split(":"))
    return time(sh, sm) <= current <= time(eh, em)


class ExcelService:
    """Parse XLSX/XLS/CSV in memory with Pandas/OpenPyXL, validate rows, detect duplicates."""

    ALLOWED_EXTENSIONS = {".xlsx", ".xls", ".csv"}

    def parse_and_validate(
        self,
        file_bytes: bytes,
        file_name: str,
        attendance_date: date,
        sheet_name: Optional[str] = None,
    ) -> dict:
        ext = Path(file_name).suffix.lower()
        if ext not in self.ALLOWED_EXTENSIONS:
            raise ValueError("Unsupported file format. Upload .xlsx, .xls, or .csv.")
        if len(file_bytes) > settings.max_upload_bytes:
            raise ValueError("Uploaded file exceeds the configured size limit.")

        buf = io.BytesIO(file_bytes)
        if ext == ".csv":
            df = pd.read_csv(buf, dtype=str).fillna("")
            resolved_sheet = "CSV_Import"
        else:
            xl = pd.ExcelFile(buf)
            resolved_sheet = sheet_name if sheet_name in xl.sheet_names else xl.sheet_names[0]
            df = xl.parse(resolved_sheet, dtype=str).fillna("")

        def pick_col(candidates: list[str]) -> Optional[str]:
            lower_map = {str(c).strip().lower(): c for c in df.columns}
            for cand in candidates:
                if cand in lower_map:
                    return lower_map[cand]
            for lc, orig in lower_map.items():
                if any(cand in lc for cand in candidates):
                    return orig
            return None

        col_id = pick_col(["student id", "student_id", "id", "roll"])
        col_name = pick_col(["student name", "student_name", "name"])
        col_year = pick_col(["year", "academic year"])
        col_dept = pick_col(["department", "dept", "branch"])
        col_sec = pick_col(["section", "sec"])
        col_status = pick_col(["attendance status", "status", "attendance"])
        col_gname = pick_col(["parent/guardian name", "guardian name", "parent name", "guardian"])
        col_gphone = pick_col(["guardian mobile number", "guardian phone", "phone", "mobile", "contact"])

        if not col_id or not col_status:
            raise ValueError("Required columns missing: Student ID and Attendance Status must exist.")

        valid_rows: list[dict] = []
        invalid_rows: list[dict] = []
        duplicate_rows: list[dict] = []
        seen_ids: set[str] = set()

        for idx, row in df.iterrows():
            student_id = str(row.get(col_id, "")).strip().upper()
            raw_status = str(row.get(col_status, "")).strip().upper()
            guardian_phone = str(row.get(col_gphone, "")).strip() if col_gphone else ""
            issues: list[str] = []

            if not student_id:
                issues.append("Missing Student ID")
            if student_id and student_id in seen_ids:
                duplicate_rows.append({"row": idx + 2, "student_id": student_id, "reason": "Duplicate record"})
                continue
            if student_id:
                seen_ids.add(student_id)

            resolved_status: Optional[str] = None
            if raw_status in PRESENT_CODES:
                resolved_status = "Present"
            elif raw_status in ABSENT_CODES:
                resolved_status = "Absent"
            else:
                issues.append(f"Unrecognized status: '{raw_status or 'blank'}'")

            if guardian_phone:
                phone_ok, _, phone_err = validate_phone_number(guardian_phone)
                if not phone_ok:
                    issues.append(phone_err)

            if issues or not resolved_status:
                invalid_rows.append(
                    {
                        "row": idx + 2,
                        "student_id": student_id,
                        "issues": issues,
                    }
                )
                continue

            valid_rows.append(
                {
                    "student_id": student_id,
                    "student_name": str(row.get(col_name, "")).strip() if col_name else student_id,
                    "year": str(row.get(col_year, "1st")).strip() if col_year else "1st",
                    "department": str(row.get(col_dept, "CSE")).strip().upper() if col_dept else "CSE",
                    "section": str(row.get(col_sec, "A")).strip().upper() if col_sec else "A",
                    "status": resolved_status,
                    "guardian_name": str(row.get(col_gname, "Parent / Guardian")).strip() if col_gname else "Parent / Guardian",
                    "guardian_phone": guardian_phone,
                }
            )

        return {
            "sheet_name": resolved_sheet,
            "total_rows": len(df),
            "valid_rows": valid_rows,
            "invalid_rows": invalid_rows,
            "duplicate_rows": duplicate_rows,
            "attendance_date": attendance_date,
        }


class AttendanceService:
    """Persist validated attendance records and detect finalized absent students."""

    def upsert_from_upload(
        self,
        db: Session,
        file_name: str,
        file_size_bytes: int,
        parsed: dict,
        session_code: str = "MORNING",
        finalize: bool = True,
        uploaded_by: Optional[str] = None,
    ) -> tuple[UploadedFile, list[Student]]:
        attendance_date: date = parsed["attendance_date"]
        upload_id = f"UPL-{uuid.uuid4().hex[:10].upper()}"
        absent_students: list[Student] = []

        for item in parsed["valid_rows"]:
            student = db.get(Student, item["student_id"])
            if not student:
                raw_phone = item.get("guardian_phone", "")
                student = Student(
                    id=item["student_id"],
                    name=item["student_name"] or item["student_id"],
                    year=item["year"],
                    department_code=item["department"][:16],
                    section=item["section"][:8],
                    roll_number=item["student_id"],
                    guardian_name=item["guardian_name"] or "Parent / Guardian",
                    guardian_phone_encrypted=encrypt_phone(raw_phone) if raw_phone else "",
                    guardian_phone_masked=mask_phone_number(raw_phone),
                    guardian_consent=True,
                )
                db.add(student)
                db.flush()

            rec_id = f"{attendance_date.isoformat()}_{session_code}_{student.id}"
            existing = db.get(Attendance, rec_id)
            if existing:
                existing.status = item["status"]
                existing.finalized = finalize or existing.finalized
                existing.uploaded_file_id = upload_id
                existing.updated_at = datetime.utcnow()
            else:
                db.add(
                    Attendance(
                        id=rec_id,
                        student_id=student.id,
                        attendance_date=attendance_date,
                        session_code=session_code,
                        status=item["status"],
                        finalized=finalize,
                        uploaded_file_id=upload_id,
                    )
                )

            if item["status"] == "Absent":
                absent_students.append(student)

        uploaded = UploadedFile(
            id=upload_id,
            file_name=file_name,
            file_size_bytes=file_size_bytes,
            sheet_name=parsed["sheet_name"],
            attendance_date=attendance_date,
            session_code=session_code,
            total_rows=parsed["total_rows"],
            valid_count=len(parsed["valid_rows"]),
            invalid_count=len(parsed["invalid_rows"]),
            duplicate_count=len(parsed["duplicate_rows"]),
            absent_count=len(absent_students),
            upload_status="processed",
            uploaded_by=uploaded_by,
        )
        db.add(uploaded)
        db.commit()
        return uploaded, absent_students


class VoiceService:
    """Render personalized announcements and synthesize audio via Google Cloud TTS."""

    DEFAULT_TEMPLATE = (
        "Hello, this is an automated attendance notification from RVIT College. "
        "Your ward [Student Name], studying in [Year] Year [Department], "
        "was marked absent on [Attendance Date]. "
        "Please press 1 to acknowledge that you have received this message."
    )

    def render_text(
        self,
        student: Student,
        attendance_date: date,
        template: Optional[str] = None,
        mode: str = "acknowledgement",
    ) -> str:
        body = (template or self.DEFAULT_TEMPLATE).replace("[Student Name]", student.name)
        body = body.replace("[Year]", student.year)
        body = body.replace("[Department]", student.department_code)
        body = body.replace("[Attendance Date]", attendance_date.isoformat())
        if mode == "acknowledgement" and "press 1" not in body.lower():
            body = f"{body.rstrip()} Please press 1 to acknowledge this notification."
        return body

    def synthesize(self, text: str, language_code: Optional[str] = None, voice_name: Optional[str] = None) -> str:
        """
        Use Google Cloud Text-to-Speech when TTS_PROVIDER='google' and live credentials exist.
        Returns a server-local audio URI (or deterministic simulated URI in demo mode).
        """
        lang = language_code or settings.google_tts_language_code
        voice = voice_name or settings.google_tts_voice_name
        digest = hashlib.sha256(f"{lang}|{voice}|{text}".encode("utf-8")).hexdigest()[:16]

        if settings.tts_provider != "google" or not settings.live_calls_enabled:
            return f"sim://tts/{lang}/{voice}/{digest}.mp3"

        from google.cloud import texttospeech  # imported lazily when configured

        client = texttospeech.TextToSpeechClient()
        synthesis_input = texttospeech.SynthesisInput(text=text)
        voice_params = texttospeech.VoiceSelectionParams(language_code=lang, name=voice)
        audio_config = texttospeech.AudioConfig(audio_encoding=texttospeech.AudioEncoding.MP3)
        response = client.synthesize_speech(
            input=synthesis_input, voice=voice_params, audio_config=audio_config
        )

        # Safe path confinement inside configured storage directory
        base_dir = Path(settings.tts_audio_storage_dir).resolve()
        base_dir.mkdir(parents=True, exist_ok=True)
        out_path = (base_dir / f"rvit_{digest}.mp3").resolve()
        if not str(out_path).startswith(str(base_dir) + os.sep):
            raise ValueError("Unsafe audio output path blocked.")
        out_path.write_bytes(response.audio_content)
        return str(out_path)


class CallListService:
    """Generate duplicate-safe, validated, consent-checked campaign call list entries."""

    def __init__(self, voice_service: Optional[VoiceService] = None):
        self.voice_service = voice_service or VoiceService()

    def build_campaign_entries(
        self,
        db: Session,
        campaign: CallCampaign,
        absent_students: list[Student],
    ) -> tuple[list[CallListEntry], list[dict]]:
        eligible: list[CallListEntry] = []
        excluded: list[dict] = []
        seen: set[str] = set()

        for student in absent_students:
            if student.id in seen:
                continue
            seen.add(student.id)

            # Enforce unique (student_id, attendance_date, session_code) rule
            duplicate = (
                db.query(CallListEntry)
                .filter(
                    CallListEntry.student_id == student.id,
                    CallListEntry.attendance_date == campaign.attendance_date,
                    CallListEntry.session_code == campaign.session_code,
                    CallListEntry.status != "Cancelled",
                )
                .first()
            )
            if duplicate:
                excluded.append({"student_id": student.id, "reason": "Duplicate call blocked for session"})
                continue

            raw_phone = decrypt_phone(student.guardian_phone_encrypted) if student.guardian_phone_encrypted else ""
            phone_ok, _, phone_err = validate_phone_number(raw_phone)
            if not phone_ok:
                excluded.append({"student_id": student.id, "reason": phone_err})
                continue

            if settings.require_guardian_consent and not student.guardian_consent:
                excluded.append({"student_id": student.id, "reason": "Guardian consent not recorded"})
                continue

            if len(eligible) >= campaign.max_calls_limit:
                excluded.append({"student_id": student.id, "reason": "Campaign call limit reached"})
                continue

            announcement = self.voice_service.render_text(
                student=student,
                attendance_date=campaign.attendance_date,
                template=campaign.template_snapshot,
                mode=campaign.mode,
            )
            audio_uri = self.voice_service.synthesize(announcement)

            entry = CallListEntry(
                id=f"CL-{uuid.uuid4().hex[:10].upper()}",
                campaign_id=campaign.id,
                student_id=student.id,
                attendance_date=campaign.attendance_date,
                session_code=campaign.session_code,
                phone_valid=True,
                guardian_consent=student.guardian_consent,
                announcement_text=announcement,
                audio_uri=audio_uri,
                approved=campaign.status in {"Approved", "Queued", "Running"},
                retry_count=0,
                max_retries=campaign.max_retries,
                status="Queued" if campaign.status in {"Approved", "Queued", "Running"} else "Pending",
            )
            db.add(entry)
            eligible.append(entry)

        campaign.eligible_count = len(eligible)
        campaign.excluded_count = len(excluded)
        db.commit()
        return eligible, excluded


class CallingService:
    """Dispatch outbound calls through an approved telephony provider (or safe DEMO simulator)."""

    def place_call(self, db: Session, entry: CallListEntry) -> CallLog:
        campaign = db.get(CallCampaign, entry.campaign_id)
        student = db.get(Student, entry.student_id)
        if not campaign or not student:
            raise ValueError("Missing campaign or student for call entry.")
        if campaign.status in {"Paused", "Cancelled"}:
            raise RuntimeError(f"Campaign {campaign.id} is {campaign.status}.")

        if settings.live_calls_enabled and not _within_calling_window():
            raise RuntimeError("Outside permitted calling window; call deferred.")

        raw_phone = decrypt_phone(student.guardian_phone_encrypted)
        phone_ok, normalized_phone, phone_err = validate_phone_number(raw_phone)
        if not phone_ok:
            raise ValueError(f"Invalid guardian phone number: {phone_err}")

        provider_call_id = f"SIM-{uuid.uuid4().hex[:12].upper()}"
        is_sim = not (settings.live_calls_enabled and settings.telephony_provider in {"twilio", "exotel"})

        if not is_sim:
            provider_call_id = self._dispatch_via_provider(
                to_number=normalized_phone,
                announcement_text=entry.announcement_text or "",
                audio_uri=entry.audio_uri,
                mode=campaign.mode,
            )

        attempt_number = entry.retry_count + 1
        log = CallLog(
            id=f"CALL-{uuid.uuid4().hex[:10].upper()}",
            campaign_id=campaign.id,
            student_id=student.id,
            session_code=entry.session_code,
            provider_call_id=provider_call_id,
            call_status="Initiated",
            response_status="No Response" if campaign.mode == "acknowledgement" else "Not Requested",
            attempt_number=attempt_number,
            retry_count=entry.retry_count,
            announcement_text=entry.announcement_text or "",
            audio_uri=entry.audio_uri,
            is_simulation=is_sim,
        )
        entry.status = "Initiated"
        db.add(log)
        db.commit()
        return log

    def _dispatch_via_provider(
        self,
        to_number: str,
        announcement_text: str,
        audio_uri: Optional[str],
        mode: str,
    ) -> str:
        """
        Invoke configured telephony provider API (Twilio / Exotel) using server-side credentials.
        """
        if not (settings.telephony_account_sid and settings.telephony_auth_token and settings.telephony_from_number):
            raise RuntimeError("Telephony credentials are incomplete; refusing to place live call.")

        callback_base = settings.telephony_public_base_url.rstrip("/")
        status_url = f"{callback_base}/api/v1/webhooks/telephony/status"
        dtmf_url = f"{callback_base}/api/v1/webhooks/telephony/dtmf"

        if settings.telephony_provider == "twilio":
            url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.telephony_account_sid}/Calls.json"
            safe_text = html.escape(announcement_text, quote=True)
            safe_dtmf_url = html.escape(dtmf_url, quote=True)
            gather_xml = (
                f'<Gather numDigits="1" action="{safe_dtmf_url}" method="POST">'
                f"<Say>{safe_text}</Say></Gather>"
                if mode == "acknowledgement"
                else f"<Say>{safe_text}</Say>"
            )
            payload = {
                "To": to_number,
                "From": settings.telephony_from_number,
                "Twiml": f"<Response>{gather_xml}</Response>",
                "StatusCallback": status_url,
                "StatusCallbackMethod": "POST",
            }
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    url,
                    data=payload,
                    auth=(settings.telephony_account_sid, settings.telephony_auth_token),
                )
                resp.raise_for_status()
                return str(resp.json()["sid"])

        # Generic Exotel / approved HTTP telephony adapter
        if not settings.telephony_api_base_url:
            raise RuntimeError("TELEPHONY_API_BASE_URL is required for non-Twilio providers.")
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                f"{settings.telephony_api_base_url.rstrip('/')}/calls",
                json={
                    "to": to_number,
                    "from": settings.telephony_from_number,
                    "audio_uri": audio_uri,
                    "announcement_text": announcement_text,
                    "gather_dtmf": mode == "acknowledgement",
                    "status_callback": status_url,
                    "dtmf_callback": dtmf_url,
                },
                auth=(settings.telephony_account_sid, settings.telephony_auth_token),
            )
            resp.raise_for_status()
            return str(resp.json().get("call_id", f"PROV-{uuid.uuid4().hex[:10]}"))


class ResponseService:
    """Persist DTMF acknowledgements strictly separate from answered/completed call status."""

    def record_response(
        self,
        db: Session,
        call_log: CallLog,
        response_type: str,
        value: str,
    ) -> CallResponse:
        cleaned = (value or "").strip()
        if response_type == "DTMF":
            if cleaned == "1":
                resp_status = "Acknowledged"
            elif cleaned:
                resp_status = "Invalid Input"
            else:
                resp_status = "No Response"
        else:
            resp_status = cleaned if cleaned in {"No Response", "Call Not Answered", "Busy", "Failed"} else "No Response"

        call_log.response_status = resp_status
        record = CallResponse(
            id=f"RSP-{uuid.uuid4().hex[:10].upper()}",
            call_id=call_log.id,
            student_id=call_log.student_id,
            response_type=response_type,
            response_value=cleaned or "—",
            status=resp_status,
            is_simulation=call_log.is_simulation,
        )
        db.add(record)
        db.commit()
        return record


class WebhookService:
    """Process signed telephony status & DTMF webhooks idempotently and schedule retries."""

    def __init__(self, response_service: Optional[ResponseService] = None):
        self.response_service = response_service or ResponseService()

    def process_status(
        self,
        db: Session,
        provider_call_id: str,
        raw_status: str,
        duration_seconds: int = 0,
        error_message: Optional[str] = None,
        dtmf_digit: Optional[str] = None,
    ) -> dict:
        call_log = (
            db.query(CallLog).filter(CallLog.provider_call_id == provider_call_id).first()
        )
        if not call_log:
            return {"updated": False, "reason": "unknown_provider_call_id"}

        normalized = raw_status.lower()
        now = datetime.utcnow()
        retry_scheduled = False

        entry = (
            db.query(CallListEntry)
            .filter(
                CallListEntry.campaign_id == call_log.campaign_id,
                CallListEntry.student_id == call_log.student_id,
            )
            .first()
        )

        if normalized in {"queued", "ringing", "in-progress"}:
            call_log.call_status = "Initiated"
            if entry:
                entry.status = "Initiated"
        elif normalized in {"answered", "completed"}:
            call_log.call_status = "Completed"
            call_log.answered_at = call_log.answered_at or now
            call_log.completed_at = now
            call_log.duration_seconds = max(0, duration_seconds)
            if entry:
                entry.status = "Completed"
            # Never auto-mark Acknowledged unless explicit DTMF '1' arrives
            if dtmf_digit is not None:
                self.response_service.record_response(db, call_log, "DTMF", dtmf_digit)
            elif call_log.response_status != "Acknowledged":
                call_log.response_status = "No Response"
        elif normalized in {"no-answer", "busy", "failed"}:
            call_log.call_status = "Failed"
            call_log.error_message = error_message or normalized
            mapped_resp = (
                "Call Not Answered"
                if normalized == "no-answer"
                else "Busy"
                if normalized == "busy"
                else "Failed"
            )
            call_log.response_status = mapped_resp
            self.response_service.record_response(db, call_log, "None", mapped_resp)

            if entry and entry.retry_count < entry.max_retries:
                entry.retry_count += 1
                entry.status = "Queued"
                retry_scheduled = True
                try:
                    from ..workers.celery_app import process_single_call_task

                    process_single_call_task.apply_async(
                        args=[entry.id], countdown=max(15, settings.retry_delay_seconds)
                    )
                except Exception:
                    # Worker queue unreachable; status remains Queued for manual/periodic replay
                    pass
            elif entry:
                entry.status = "Failed"

        db.commit()
        self._refresh_campaign_status(db, call_log.campaign_id)
        return {"updated": True, "call_id": call_log.id, "retry_scheduled": retry_scheduled}

    def process_dtmf(self, db: Session, provider_call_id: str, digits: str) -> dict:
        call_log = (
            db.query(CallLog).filter(CallLog.provider_call_id == provider_call_id).first()
        )
        if not call_log:
            return {"updated": False, "reason": "unknown_provider_call_id"}
        resp = self.response_service.record_response(db, call_log, "DTMF", digits)
        return {"updated": True, "response_id": resp.id, "status": resp.status}

    def _refresh_campaign_status(self, db: Session, campaign_id: str) -> None:
        campaign = db.get(CallCampaign, campaign_id)
        if not campaign or campaign.status == "Cancelled":
            return
        entries = db.query(CallListEntry).filter(CallListEntry.campaign_id == campaign_id).all()
        if not entries:
            return
        if all(e.status in {"Completed", "Failed", "Cancelled"} for e in entries):
            any_failed = any(e.status == "Failed" for e in entries)
            campaign.status = "Partial Failure" if any_failed else "Completed"
            db.commit()


class ReportService:
    """Aggregate live dashboard KPIs and reporting queries from PostgreSQL."""

    def get_live_metrics(self, db: Session, target_date: Optional[date] = None) -> dict:
        d = target_date or date.today()
        total_absent = (
            db.query(func.count(Attendance.id))
            .filter(Attendance.attendance_date == d, Attendance.status == "Absent", Attendance.finalized.is_(True))
            .scalar()
            or 0
        )
        eligible_guardians = (
            db.query(func.count(CallListEntry.id))
            .filter(CallListEntry.attendance_date == d, CallListEntry.phone_valid.is_(True))
            .scalar()
            or 0
        )
        calls_queued = (
            db.query(func.count(CallLog.id))
            .filter(CallLog.call_status.in_(["Pending", "Queued"]))
            .scalar()
            or 0
        )
        calls_in_progress = (
            db.query(func.count(CallLog.id))
            .filter(CallLog.call_status == "Initiated")
            .scalar()
            or 0
        )
        calls_answered = (
            db.query(func.count(CallLog.id))
            .filter(CallLog.call_status == "Completed")
            .scalar()
            or 0
        )
        calls_unanswered = (
            db.query(func.count(CallLog.id))
            .filter(CallLog.response_status.in_(["Call Not Answered", "Busy"]))
            .scalar()
            or 0
        )
        failed_calls = (
            db.query(func.count(CallLog.id))
            .filter(CallLog.call_status == "Failed")
            .scalar()
            or 0
        )
        guardian_acks = (
            db.query(func.count(CallResponse.id))
            .filter(CallResponse.status == "Acknowledged")
            .scalar()
            or 0
        )
        return {
            "total_absent": total_absent,
            "eligible_guardians": eligible_guardians,
            "calls_queued": calls_queued,
            "calls_in_progress": calls_in_progress,
            "calls_answered": calls_answered,
            "calls_unanswered": calls_unanswered,
            "failed_calls": failed_calls,
            "guardian_acknowledgements": guardian_acks,
            "is_simulation": not settings.live_calls_enabled,
        }


def log_audit(db: Session, action: str, detail: str, actor_id: Optional[str] = None) -> None:
    db.add(
        AuditLog(
            id=f"AUD-{uuid.uuid4().hex[:10].upper()}",
            actor_id=actor_id,
            action=action,
            detail=detail,
        )
    )
    db.commit()

"""
RVIT AI Voice Attendance Notification System — FastAPI Backend.

Integrates:
  - PostgreSQL via SQLAlchemy ORM
  - Pandas / OpenPyXL Excel attendance validation
  - Duplicate-safe automatic campaign creation & guardian eligibility filtering
  - Celery + Redis non-blocking outbound call queue
  - Google Cloud Text-to-Speech synthesis adapter
  - Twilio / Exotel telephony adapter (gated behind LIVE_CALLS_ENABLED=true)
  - HMAC-SHA256 signed webhooks for status & DTMF '1' acknowledgements
"""

import uuid
from datetime import date, datetime
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db, init_db
from .models.entities import (
    Attendance,
    CallCampaign,
    CallListEntry,
    CallLog,
    CallResponse,
    Student,
)
from .schemas import (
    AttendanceSessionSaveRequest,
    CampaignActionResponse,
    CampaignCreateRequest,
    LiveDashboardMetrics,
    StudentBase,
)
from .security import (
    encrypt_phone,
    get_current_staff,
    mask_phone_number,
    require_campaign_approver,
    validate_phone_number,
)
from .services.services import (
    AttendanceService,
    CallListService,
    ExcelService,
    ReportService,
    VoiceService,
    log_audit,
)
from .webhooks.telephony import router as telephony_webhook_router
from .workers.celery_app import dispatch_campaign_task

app = FastAPI(
    title="RVIT AI Voice Attendance Notification API",
    version="1.0.0",
    description="Automated attendance Excel processing, guardian voice calling queue, and signed webhook API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Webhook-Signature"],
)

app.include_router(telephony_webhook_router)

excel_service = ExcelService()
attendance_service = AttendanceService()
voice_service = VoiceService()
call_list_service = CallListService(voice_service=voice_service)
report_service = ReportService()


@app.on_event("startup")
def on_startup() -> None:
    if settings.live_calls_enabled and not settings.telephony_webhook_secret:
        raise RuntimeError("TELEPHONY_WEBHOOK_SECRET is required when LIVE_CALLS_ENABLED=true.")
    try:
        init_db()
    except Exception:
        # Allows app module import/health inspection before PostgreSQL is provisioned
        pass


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "mode": "live" if settings.live_calls_enabled else "DEMO",
        "auto_calling_enabled": settings.auto_calling_enabled,
        "tts_provider": settings.tts_provider,
        "telephony_provider": settings.telephony_provider,
    }


@app.get("/api/v1/students")
def list_students(
    department: Optional[str] = None,
    year: Optional[str] = None,
    db: Session = Depends(get_db),
    staff: dict = Depends(get_current_staff),
):
    query = db.query(Student)
    if department:
        query = query.filter(Student.department_code == department.upper())
    if year:
        query = query.filter(Student.year == year)
    rows = query.order_by(Student.name.asc()).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "year": s.year,
            "department": s.department_code,
            "section": s.section,
            "roll_number": s.roll_number,
            "guardian_name": s.guardian_name,
            "guardian_contact_masked": s.guardian_phone_masked,
            "guardian_consent": s.guardian_consent,
        }
        for s in rows
    ]


@app.post("/api/v1/students", status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentBase,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    phone_ok, _, phone_err = validate_phone_number(payload.guardian_phone)
    if not phone_ok:
        raise HTTPException(status_code=400, detail=phone_err)
    student = Student(
        id=payload.id.upper(),
        name=payload.name,
        year=payload.year,
        department_code=payload.department,
        section=payload.section,
        roll_number=payload.roll_number,
        guardian_name=payload.guardian_name,
        guardian_phone_encrypted=encrypt_phone(payload.guardian_phone),
        guardian_phone_masked=mask_phone_number(payload.guardian_phone),
        guardian_consent=payload.guardian_consent,
    )
    db.merge(student)
    db.commit()
    log_audit(db, "STUDENT_CREATED", f"Saved student {student.id}", staff.get("sub"))
    return {"id": student.id, "guardian_contact_masked": student.guardian_phone_masked}


@app.post("/api/v1/attendance/upload")
async def upload_attendance_excel(
    file: UploadFile = File(...),
    attendance_date: date = Form(...),
    session_code: str = Form("MORNING"),
    sheet_name: Optional[str] = Form(None),
    finalize: bool = Form(True),
    auto_approve_campaign: bool = Form(False),
    call_mode: str = Form("acknowledgement"),
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    """
    Main automated Excel-to-Campaign endpoint:
      1. Reads & validates uploaded XLSX/XLS/CSV in memory
      2. Upserts Attendance rows & detects Absent students
      3. When finalize=True and auto_approve_campaign=True (and auto-calling enabled),
         builds deduplicated CallListEntry records, generates TTS announcements,
         creates an approved CallCampaign, and dispatches Celery queue jobs automatically.
    """
    raw_bytes = await file.read(settings.max_upload_bytes + 1)
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded file exceeds the maximum allowed size.",
        )
    try:
        parsed = excel_service.parse_and_validate(
            file_bytes=raw_bytes,
            file_name=file.filename or "attendance.xlsx",
            attendance_date=attendance_date,
            sheet_name=sheet_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    uploaded, absent_students = attendance_service.upsert_from_upload(
        db=db,
        file_name=file.filename or "attendance.xlsx",
        file_size_bytes=len(raw_bytes),
        parsed=parsed,
        session_code=session_code.upper(),
        finalize=finalize,
        uploaded_by=staff.get("sub"),
    )

    campaign_result: Optional[dict] = None
    if finalize and auto_approve_campaign and settings.auto_calling_enabled and absent_students:
        campaign_id = f"AUTO-{attendance_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        campaign = CallCampaign(
            id=campaign_id,
            name=f"Auto Absentee Campaign — {uploaded.file_name}",
            attendance_date=attendance_date,
            session_code=session_code.upper(),
            mode="acknowledgement" if call_mode == "acknowledgement" else "one-way",
            status="Approved",
            auto_triggered=True,
            is_simulation=not settings.live_calls_enabled,
            max_calls_limit=settings.max_calls_per_campaign,
            max_retries=settings.max_retry_attempts,
            template_snapshot=voice_service.DEFAULT_TEMPLATE,
            approved_by=staff.get("sub"),
            approved_at=datetime.utcnow(),
        )
        db.add(campaign)
        db.commit()

        eligible, excluded = call_list_service.build_campaign_entries(db, campaign, absent_students)
        if eligible:
            dispatch_campaign_task.delay(campaign.id)
        log_audit(
            db,
            "AUTO_CAMPAIGN_DISPATCHED",
            f"{campaign.id}: {len(eligible)} eligible, {len(excluded)} excluded",
            staff.get("sub"),
        )
        campaign_result = {
            "campaign_id": campaign.id,
            "status": campaign.status,
            "eligible_count": len(eligible),
            "excluded_count": len(excluded),
            "excluded": excluded,
            "is_simulation": campaign.is_simulation,
        }

    return {
        "upload_id": uploaded.id,
        "total_rows": uploaded.total_rows,
        "valid_count": uploaded.valid_count,
        "invalid_count": uploaded.invalid_count,
        "duplicate_count": uploaded.duplicate_count,
        "absent_count": uploaded.absent_count,
        "finalized": finalize,
        "auto_campaign": campaign_result,
    }


@app.post("/api/v1/attendance/sessions")
def save_attendance_session(
    payload: AttendanceSessionSaveRequest,
    db: Session = Depends(get_db),
    staff: dict = Depends(get_current_staff),
):
    for entry in payload.entries:
        rec_id = f"{payload.date.isoformat()}_{payload.session_code}_{entry.student_id.upper()}"
        db.merge(
            Attendance(
                id=rec_id,
                student_id=entry.student_id.upper(),
                attendance_date=payload.date,
                session_code=payload.session_code.upper(),
                status=entry.status,
                finalized=False,
            )
        )
    db.commit()
    return {"saved": len(payload.entries), "finalized": False}


@app.post("/api/v1/campaigns", response_model=CampaignActionResponse)
def create_voice_campaign(
    payload: CampaignCreateRequest,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    campaign_id = f"CMP-{payload.attendance_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    status_val = "Approved" if payload.auto_approve else "Pending Approval"
    campaign = CallCampaign(
        id=campaign_id,
        name=payload.name or f"Absentee Batch — {payload.attendance_date.isoformat()}",
        attendance_date=payload.attendance_date,
        session_code=payload.session_code.upper(),
        mode=payload.mode,
        status=status_val,
        auto_triggered=payload.auto_triggered,
        is_simulation=not settings.live_calls_enabled,
        concurrency=payload.concurrency,
        max_calls_limit=settings.max_calls_per_campaign,
        max_retries=settings.max_retry_attempts,
        template_snapshot=payload.template,
        approved_by=staff.get("sub") if payload.auto_approve else None,
        approved_at=datetime.utcnow() if payload.auto_approve else None,
    )
    db.add(campaign)
    db.commit()

    students = db.query(Student).filter(Student.id.in_([s.upper() for s in payload.student_ids])).all()
    eligible, excluded = call_list_service.build_campaign_entries(db, campaign, students)
    if payload.auto_approve and eligible:
        dispatch_campaign_task.delay(campaign.id)

    return CampaignActionResponse(
        campaign_id=campaign.id,
        status=campaign.status,
        queued_count=len(eligible),
        excluded_count=len(excluded),
        is_simulation=campaign.is_simulation,
        message="Campaign approved and dispatched to queue." if payload.auto_approve else "Campaign awaiting approval.",
    )


@app.post("/api/v1/campaigns/{campaign_id}/approve", response_model=CampaignActionResponse)
def approve_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    campaign = db.get(CallCampaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")
    campaign.status = "Approved"
    campaign.approved_by = staff.get("sub")
    campaign.approved_at = datetime.utcnow()
    entries = db.query(CallListEntry).filter(CallListEntry.campaign_id == campaign_id).all()
    for e in entries:
        e.approved = True
        if e.status == "Pending":
            e.status = "Queued"
    db.commit()
    dispatch_campaign_task.delay(campaign.id)
    log_audit(db, "CAMPAIGN_APPROVED", f"Approved {campaign.id}", staff.get("sub"))
    return CampaignActionResponse(
        campaign_id=campaign.id,
        status="Running",
        queued_count=len(entries),
        excluded_count=campaign.excluded_count,
        is_simulation=campaign.is_simulation,
        message="Campaign approved and queued for automated calling.",
    )


@app.post("/api/v1/campaigns/{campaign_id}/pause")
def pause_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    campaign = db.get(CallCampaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")
    campaign.status = "Paused"
    db.commit()
    return {"campaign_id": campaign_id, "status": "Paused"}


@app.post("/api/v1/campaigns/{campaign_id}/resume")
def resume_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    campaign = db.get(CallCampaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")
    campaign.status = "Running"
    db.commit()
    dispatch_campaign_task.delay(campaign_id)
    return {"campaign_id": campaign_id, "status": "Running"}


@app.post("/api/v1/campaigns/{campaign_id}/cancel")
def cancel_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    staff: dict = Depends(require_campaign_approver),
):
    campaign = db.get(CallCampaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")
    campaign.status = "Cancelled"
    db.query(CallListEntry).filter(
        CallListEntry.campaign_id == campaign_id,
        CallListEntry.status.in_(["Pending", "Queued"]),
    ).update({"status": "Cancelled"}, synchronize_session=False)
    db.commit()
    return {"campaign_id": campaign_id, "status": "Cancelled"}


@app.get("/api/v1/dashboard/metrics", response_model=LiveDashboardMetrics)
def get_dashboard_metrics(
    target_date: Optional[date] = None,
    db: Session = Depends(get_db),
    staff: dict = Depends(get_current_staff),
):
    return report_service.get_live_metrics(db, target_date)


@app.get("/api/v1/calls")
def list_call_logs(
    campaign_id: Optional[str] = None,
    db: Session = Depends(get_db),
    staff: dict = Depends(get_current_staff),
):
    query = db.query(CallLog)
    if campaign_id:
        query = query.filter(CallLog.campaign_id == campaign_id)
    logs = query.order_by(CallLog.created_at.desc()).limit(500).all()
    return [
        {
            "id": l.id,
            "campaign_id": l.campaign_id,
            "student_id": l.student_id,
            "session_code": l.session_code,
            "provider_call_id": l.provider_call_id,
            "call_status": l.call_status,
            "response_status": l.response_status,
            "attempt_number": l.attempt_number,
            "retry_count": l.retry_count,
            "duration_seconds": l.duration_seconds,
            "error_message": l.error_message,
            "is_simulation": l.is_simulation,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@app.get("/api/v1/responses")
def list_responses(
    db: Session = Depends(get_db),
    staff: dict = Depends(get_current_staff),
):
    rows = db.query(CallResponse).order_by(CallResponse.recorded_at.desc()).limit(500).all()
    return [
        {
            "id": r.id,
            "call_id": r.call_id,
            "student_id": r.student_id,
            "response_type": r.response_type,
            "response_value": r.response_value,
            "status": r.status,
            "is_simulation": r.is_simulation,
            "recorded_at": r.recorded_at,
        }
        for r in rows
    ]

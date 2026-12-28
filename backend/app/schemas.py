from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

AcademicYear = Literal["1st", "2nd", "3rd", "4th"]
DepartmentCode = Literal["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT"]
SectionCode = Literal["A", "B", "C"]
AttendanceStatus = Literal["Present", "Absent"]
CallMode = Literal["one-way", "acknowledgement"]
CallStatus = Literal["Pending", "Queued", "Initiated", "Completed", "Failed", "Cancelled"]
ResponseStatus = Literal[
    "Acknowledged",
    "No Response",
    "Call Not Answered",
    "Busy",
    "Failed",
    "Invalid Input",
    "Not Requested",
]


class StudentBase(BaseModel):
    id: str = Field(..., examples=["RVIT24CSE001"])
    name: str
    year: AcademicYear
    department: DepartmentCode
    section: SectionCode
    roll_number: str
    guardian_name: str
    guardian_phone: str
    guardian_consent: bool = True


class AttendanceEntry(BaseModel):
    student_id: str
    status: AttendanceStatus


class AttendanceSessionSaveRequest(BaseModel):
    date: date
    year: AcademicYear
    department: DepartmentCode
    section: SectionCode
    session_code: str = "MORNING"
    entries: list[AttendanceEntry]


class CampaignCreateRequest(BaseModel):
    name: Optional[str] = None
    attendance_date: date
    session_code: str = "MORNING"
    student_ids: list[str]
    template: str
    voice_profile: str = "en-IN-Wavenet-A"
    language: str = "en-IN"
    mode: CallMode = "acknowledgement"
    auto_approve: bool = False
    auto_triggered: bool = False
    concurrency: int = Field(default=4, ge=1, le=20)


class CampaignActionResponse(BaseModel):
    campaign_id: str
    status: str
    queued_count: int = 0
    excluded_count: int = 0
    is_simulation: bool = True
    message: str


class LiveDashboardMetrics(BaseModel):
    total_absent: int
    eligible_guardians: int
    calls_queued: int
    calls_in_progress: int
    calls_answered: int
    calls_unanswered: int
    failed_calls: int
    guardian_acknowledgements: int
    is_simulation: bool


class CallLogResponse(BaseModel):
    id: str
    campaign_id: str
    student_id: str
    department: Optional[str] = None
    provider_call_id: Optional[str] = None
    call_status: CallStatus
    response_status: ResponseStatus
    attempt_number: int
    retry_count: int
    duration_seconds: int
    error_message: Optional[str] = None
    is_simulation: bool
    created_at: Optional[datetime] = None


class TelephonyStatusWebhookPayload(BaseModel):
    provider_call_id: str
    status: Literal["queued", "ringing", "in-progress", "answered", "completed", "no-answer", "busy", "failed"]
    duration_seconds: int = 0
    error_message: Optional[str] = None
    dtmf_digit: Optional[str] = None


class TelephonyDtmfWebhookPayload(BaseModel):
    provider_call_id: str
    digits: str
    confidence: Optional[float] = None

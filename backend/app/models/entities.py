"""
SQLAlchemy ORM schema for RVIT AI Voice Attendance Notification System.
Enforces unique constraints preventing duplicate attendance records and duplicate
guardian notifications for the same student, attendance date, and session.
"""

from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class User(Base):
    __tablename__ = "users"
    id = Column(String(40), primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Department(Base):
    __tablename__ = "departments"
    code = Column(String(16), primary_key=True)
    name = Column(String(120), nullable=False)
    active = Column(Boolean, default=True)


class Student(Base):
    __tablename__ = "students"
    id = Column(String(32), primary_key=True)
    name = Column(String(120), nullable=False, index=True)
    year = Column(String(10), nullable=False)
    department_code = Column(String(16), ForeignKey("departments.code"), nullable=False, index=True)
    section = Column(String(8), nullable=False)
    roll_number = Column(String(32), nullable=False)
    guardian_name = Column(String(120), nullable=False)
    guardian_phone_encrypted = Column(String(512), nullable=False)
    guardian_phone_masked = Column(String(32), nullable=False)
    guardian_consent = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class UploadedFile(Base):
    __tablename__ = "uploaded_files"
    id = Column(String(40), primary_key=True)
    file_name = Column(String(255), nullable=False)
    file_size_bytes = Column(Integer, default=0)
    sheet_name = Column(String(120), nullable=False)
    attendance_date = Column(Date, nullable=False, index=True)
    session_code = Column(String(24), default="MORNING", nullable=False)
    total_rows = Column(Integer, default=0)
    valid_count = Column(Integer, default=0)
    invalid_count = Column(Integer, default=0)
    duplicate_count = Column(Integer, default=0)
    absent_count = Column(Integer, default=0)
    upload_status = Column(String(24), default="processed", nullable=False)
    uploaded_by = Column(String(40), ForeignKey("users.id"), nullable=True)
    uploaded_at = Column(DateTime, default=datetime.utcnow)


class Attendance(Base):
    __tablename__ = "attendance"
    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", "session_code", name="uq_student_date_session"),
    )
    id = Column(String(96), primary_key=True)
    student_id = Column(String(32), ForeignKey("students.id"), nullable=False, index=True)
    attendance_date = Column(Date, nullable=False, index=True)
    session_code = Column(String(24), default="MORNING", nullable=False)
    status = Column(String(16), nullable=False)  # Present | Absent
    finalized = Column(Boolean, default=False, nullable=False)
    uploaded_file_id = Column(String(40), ForeignKey("uploaded_files.id"), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)


class CallCampaign(Base):
    __tablename__ = "call_campaigns"
    id = Column(String(48), primary_key=True)
    name = Column(String(180), nullable=False)
    attendance_date = Column(Date, nullable=False, index=True)
    session_code = Column(String(24), default="MORNING", nullable=False)
    mode = Column(String(24), nullable=False)  # one-way | acknowledgement
    status = Column(String(32), nullable=False, index=True)
    auto_triggered = Column(Boolean, default=False, nullable=False)
    is_simulation = Column(Boolean, default=True, nullable=False)
    concurrency = Column(Integer, default=4)
    max_calls_limit = Column(Integer, default=100)
    max_retries = Column(Integer, default=2)
    eligible_count = Column(Integer, default=0)
    excluded_count = Column(Integer, default=0)
    template_snapshot = Column(Text, nullable=False)
    approved_by = Column(String(40), ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    scheduled_for = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class CallListEntry(Base):
    __tablename__ = "call_list"
    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", "session_code", name="uq_call_once_per_session"),
    )
    id = Column(String(64), primary_key=True)
    campaign_id = Column(String(48), ForeignKey("call_campaigns.id"), nullable=False, index=True)
    student_id = Column(String(32), ForeignKey("students.id"), nullable=False, index=True)
    attendance_date = Column(Date, nullable=False)
    session_code = Column(String(24), default="MORNING", nullable=False)
    phone_valid = Column(Boolean, default=True, nullable=False)
    guardian_consent = Column(Boolean, default=True, nullable=False)
    exclusion_reason = Column(String(255), nullable=True)
    announcement_text = Column(Text, nullable=True)
    audio_uri = Column(String(512), nullable=True)
    approved = Column(Boolean, default=False)
    retry_count = Column(Integer, default=0, nullable=False)
    max_retries = Column(Integer, default=2, nullable=False)
    status = Column(String(24), default="Pending", index=True)


class CallLog(Base):
    __tablename__ = "call_logs"
    id = Column(String(64), primary_key=True)
    campaign_id = Column(String(48), ForeignKey("call_campaigns.id"), nullable=False, index=True)
    student_id = Column(String(32), ForeignKey("students.id"), nullable=False, index=True)
    session_code = Column(String(24), default="MORNING", nullable=False)
    provider_call_id = Column(String(128), unique=True, nullable=True, index=True)
    call_status = Column(String(24), nullable=False, index=True)  # Pending|Queued|Initiated|Completed|Failed|Cancelled
    response_status = Column(String(32), default="No Response", nullable=False)
    attempt_number = Column(Integer, default=1, nullable=False)
    retry_count = Column(Integer, default=0, nullable=False)
    duration_seconds = Column(Integer, default=0)
    announcement_text = Column(Text, nullable=False)
    audio_uri = Column(String(512), nullable=True)
    error_message = Column(Text, nullable=True)
    is_simulation = Column(Boolean, default=True, nullable=False)
    answered_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class CallResponse(Base):
    __tablename__ = "call_responses"
    id = Column(String(64), primary_key=True)
    call_id = Column(String(64), ForeignKey("call_logs.id"), nullable=False, index=True)
    student_id = Column(String(32), ForeignKey("students.id"), nullable=False)
    response_type = Column(String(24), nullable=False)  # DTMF | Speech-to-Text | None
    response_value = Column(String(255), nullable=True)
    status = Column(String(32), nullable=False, index=True)  # Acknowledged | No Response | Call Not Answered | Busy | Failed | Invalid Input
    is_simulation = Column(Boolean, default=True, nullable=False)
    recorded_at = Column(DateTime, default=datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String(64), primary_key=True)
    actor_id = Column(String(40), ForeignKey("users.id"), nullable=True)
    action = Column(String(64), nullable=False, index=True)
    detail = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

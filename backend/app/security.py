"""Security helpers: phone encryption/masking, HMAC webhook verification, and JWT staff auth."""

import hashlib
import hmac
import re
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, Header, HTTPException, status
from jose import JWTError, jwt

from .config import settings

_fernet: Optional[Fernet] = None
if settings.field_encryption_key:
    _fernet = Fernet(settings.field_encryption_key.encode("utf-8"))


def encrypt_phone(raw_phone: str) -> str:
    """Encrypt guardian mobile number at rest when FIELD_ENCRYPTION_KEY is configured."""
    cleaned = raw_phone.strip()
    if _fernet:
        return _fernet.encrypt(cleaned.encode("utf-8")).decode("utf-8")
    return cleaned


def decrypt_phone(stored_value: str) -> str:
    """Decrypt guardian mobile number strictly inside server-side calling workers."""
    if _fernet:
        try:
            return _fernet.decrypt(stored_value.encode("utf-8")).decode("utf-8")
        except InvalidToken:
            return stored_value
    return stored_value


def mask_phone_number(phone: Optional[str]) -> str:
    """Mask phone number for API responses, dashboards, logs, and CSV exports."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) < 4:
        return "****"
    return f"+** ******{digits[-4:]}"


def validate_phone_number(phone: Optional[str]) -> tuple[bool, str, str]:
    """Return (is_valid, normalized_e164_candidate, error_reason)."""
    raw = (phone or "").strip()
    if not raw:
        return False, "", "Missing guardian mobile number"
    digits = re.sub(r"\D", "", raw)
    if len(digits) < 10 or len(digits) > 15:
        return False, "", "Invalid phone length (expected 10-15 digits)"
    if re.fullmatch(r"(\d)\1{9,}", digits):
        return False, "", "Placeholder or repeated phone number rejected"
    if raw.startswith("+"):
        return True, f"+{digits}", ""
    if len(digits) == 10:
        return True, f"+91{digits}", ""
    return True, f"+{digits}", ""


def verify_webhook_signature(raw_body: bytes, provided_signature: Optional[str]) -> bool:
    """Verify HMAC-SHA256 webhook signature using constant-time comparison."""
    secret = settings.telephony_webhook_secret
    if not secret:
        # In live mode, missing webhook secret must fail closed
        return not settings.live_calls_enabled
    if not provided_signature:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    cleaned = provided_signature.removeprefix("sha256=").strip()
    return hmac.compare_digest(expected, cleaned)


def get_current_staff(authorization: Optional[str] = Header(default=None)) -> dict:
    """Validate Bearer JWT token on protected staff endpoints."""
    if not settings.jwt_secret_key:
        if not settings.live_calls_enabled:
            # Explicit local development fallback only when live calls are disabled
            return {
                "sub": "demo-admin",
                "name": "Demo Administrator",
                "role": "Administrator",
                "demo": True,
            }
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="JWT_SECRET_KEY must be configured before enabling live calls.",
        )

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authorization token.",
        )
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authorization token.",
        ) from exc
    return payload


def require_campaign_approver(staff: dict = Depends(get_current_staff)) -> dict:
    allowed_roles = {"Administrator", "Attendance Coordinator", "Department HOD"}
    if staff.get("role") not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to approve or initiate calling campaigns.",
        )
    return staff

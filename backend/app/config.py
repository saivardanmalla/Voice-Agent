"""Centralized environment-based configuration for RVIT FastAPI backend."""

import os
from dataclasses import dataclass, field


def _bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:3000")
    return [o.strip() for o in raw.split(",") if o.strip() and o.strip() != "*"]


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/rvit_attendance"
    )
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    jwt_secret_key: str = os.getenv("JWT_SECRET_KEY", "")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    field_encryption_key: str = os.getenv("FIELD_ENCRYPTION_KEY", "")
    cors_origins: list[str] = field(default_factory=_origins)

    # Safety & compliance gates
    auto_calling_enabled: bool = _bool("AUTO_CALLING_ENABLED", False)
    live_calls_enabled: bool = _bool("LIVE_CALLS_ENABLED", False)
    require_guardian_consent: bool = _bool("REQUIRE_GUARDIAN_CONSENT", True)
    call_window_start: str = os.getenv("CALL_WINDOW_START", "09:30")
    call_window_end: str = os.getenv("CALL_WINDOW_END", "17:00")
    max_calls_per_campaign: int = _int("MAX_CALLS_PER_CAMPAIGN", 100)
    max_retry_attempts: int = _int("MAX_RETRY_ATTEMPTS", 2)
    retry_delay_seconds: int = _int("RETRY_DELAY_SECONDS", 60)

    # Voice synthesis (Google Cloud TTS)
    tts_provider: str = os.getenv("TTS_PROVIDER", "simulated").lower()
    google_tts_language_code: str = os.getenv("GOOGLE_TTS_LANGUAGE_CODE", "en-IN")
    google_tts_voice_name: str = os.getenv("GOOGLE_TTS_VOICE_NAME", "en-IN-Wavenet-A")
    tts_audio_storage_dir: str = os.getenv("TTS_AUDIO_STORAGE_DIR", "/tmp/rvit_tts_audio")

    # Telephony provider & signed webhooks
    telephony_provider: str = os.getenv("TELEPHONY_PROVIDER", "simulated").lower()
    telephony_account_sid: str = os.getenv("TELEPHONY_ACCOUNT_SID", "")
    telephony_auth_token: str = os.getenv("TELEPHONY_AUTH_TOKEN", "")
    telephony_from_number: str = os.getenv("TELEPHONY_FROM_NUMBER", "")
    telephony_api_base_url: str = os.getenv("TELEPHONY_API_BASE_URL", "")
    telephony_webhook_secret: str = os.getenv("TELEPHONY_WEBHOOK_SECRET", "")
    telephony_public_base_url: str = os.getenv("TELEPHONY_PUBLIC_BASE_URL", "")

    # Upload safeguards
    max_upload_bytes: int = _int("MAX_UPLOAD_BYTES", 10 * 1024 * 1024)


settings = Settings()

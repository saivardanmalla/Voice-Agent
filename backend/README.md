# RVIT Automated Voice Calling Backend (FastAPI + PostgreSQL + Celery + Redis)

This directory contains the production-structured backend required for live automated guardian voice calling. By default `LIVE_CALLS_ENABLED=false` and `AUTO_CALLING_ENABLED=false`, so the backend operates in safe **DEMO simulation mode** until college authorization, credentials, and webhook testing are complete.

## Components

- `app/main.py` — FastAPI REST API (`upload`, `campaigns`, `approve/pause/resume/cancel`, `dashboard/metrics`, `calls`, `responses`, `students`, `health`)
- `app/models/entities.py` — SQLAlchemy ORM schema with unique constraints (`uq_student_date_session`, `uq_call_once_per_session`), encrypted phone storage, masked phone column, consent flag, retry tracking, and simulation flags
- `app/services/services.py` — Excel validation (Pandas/OpenPyXL), duplicate-safe call list builder, Google Cloud TTS synthesis adapter, Twilio/Exotel telephony adapter, separate DTMF acknowledgement recorder, signed webhook processor, and live 8-KPI reporting
- `app/workers/celery_app.py` — Celery + Redis background tasks (`dispatch_campaign_task`, `process_single_call_task`) with retry backoff and calling-window deferral
- `app/webhooks/telephony.py` — HMAC-SHA256 verified `/status` and `/dtmf` webhook endpoints
- `app/security.py` — Fernet phone encryption, phone masking, phone validation, constant-time HMAC verification, and Bearer JWT role authorization

## Local Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with PostgreSQL, Redis, JWT, Encryption, TTS, and Telephony settings
```

Start the FastAPI server and Celery worker in separate terminals:

```bash
uvicorn app.main:app --reload --port 8000
celery -A app.workers.celery_app:celery_app worker --loglevel=info --concurrency=4
```

## Enabling Live Calls Safely

1. Obtain formal college authorization and guardian consent records.
2. Configure `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `FIELD_ENCRYPTION_KEY`, and `TELEPHONY_WEBHOOK_SECRET`.
3. Configure Google Cloud TTS (`TTS_PROVIDER=google`, `GOOGLE_APPLICATION_CREDENTIALS`).
4. Configure an approved telephony provider (`TELEPHONY_PROVIDER=twilio` or `exotel`) and register your public HTTPS webhook URLs:
   - Status webhook: `POST /api/v1/webhooks/telephony/status`
   - DTMF webhook: `POST /api/v1/webhooks/telephony/dtmf`
5. Test end-to-end with approved internal test numbers before setting `AUTO_CALLING_ENABLED=true` and `LIVE_CALLS_ENABLED=true`.

"""
Celery + Redis background worker for non-blocking automated calling campaigns.

Start worker with:
  celery -A app.workers.celery_app:celery_app worker --loglevel=info --concurrency=4
"""

from celery import Celery

from ..config import settings
from ..database import SessionLocal
from ..models.entities import CallCampaign, CallListEntry
from ..services.services import CallingService

celery_app = Celery(
    "rvit_voice_agent",
    broker=settings.redis_url,
    backend=settings.redis_url,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)


@celery_app.task(name="rvit.dispatch_campaign")
def dispatch_campaign_task(campaign_id: str) -> dict:
    """Enqueue all approved CallListEntry jobs for a campaign."""
    db = SessionLocal()
    try:
        campaign = db.get(CallCampaign, campaign_id)
        if not campaign:
            return {"enqueued": 0, "error": "campaign_not_found"}
        if campaign.status not in {"Approved", "Queued", "Running"}:
            return {"enqueued": 0, "status": campaign.status}

        campaign.status = "Running"
        db.commit()

        entries = (
            db.query(CallListEntry)
            .filter(
                CallListEntry.campaign_id == campaign_id,
                CallListEntry.approved.is_(True),
                CallListEntry.status == "Queued",
            )
            .all()
        )
        for entry in entries:
            process_single_call_task.delay(entry.id)
        return {"enqueued": len(entries), "campaign_id": campaign_id}
    finally:
        db.close()


@celery_app.task(
    bind=True,
    name="rvit.process_single_call",
    max_retries=3,
    default_retry_delay=60,
)
def process_single_call_task(self, call_list_entry_id: str) -> dict:
    """Place a single authorized voice call with retry & calling-window enforcement."""
    db = SessionLocal()
    calling_service = CallingService()
    try:
        entry = db.get(CallListEntry, call_list_entry_id)
        if not entry or entry.status in {"Completed", "Cancelled"}:
            return {"skipped": True}

        call_log = calling_service.place_call(db, entry)
        return {
            "call_id": call_log.id,
            "provider_call_id": call_log.provider_call_id,
            "is_simulation": call_log.is_simulation,
        }
    except RuntimeError as exc:
        # Calling window deferral or transient provider issue -> retry later
        countdown = max(15, settings.retry_delay_seconds)
        raise self.retry(exc=exc, countdown=countdown)
    except ValueError as exc:
        # Invalid phone number -> permanently skip, do NOT retry
        entry = db.get(CallListEntry, call_list_entry_id)
        if entry:
            entry.status = "Failed"
            entry.exclusion_reason = str(exc)
            db.commit()
        return {"failed_permanent": True, "reason": str(exc)}
    finally:
        db.close()

"""Signed telephony provider status & DTMF webhook endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import TelephonyDtmfWebhookPayload, TelephonyStatusWebhookPayload
from ..security import verify_webhook_signature
from ..services.services import WebhookService

router = APIRouter(prefix="/api/v1/webhooks/telephony", tags=["webhooks"])
webhook_service = WebhookService()


@router.post("/status")
async def telephony_status_callback(
    request: Request,
    db: Session = Depends(get_db),
    x_webhook_signature: Optional[str] = Header(default=None),
):
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_webhook_signature):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature.",
        )

    payload = TelephonyStatusWebhookPayload.model_validate_json(raw_body)
    return webhook_service.process_status(
        db=db,
        provider_call_id=payload.provider_call_id,
        raw_status=payload.status,
        duration_seconds=payload.duration_seconds,
        error_message=payload.error_message,
        dtmf_digit=payload.dtmf_digit,
    )


@router.post("/dtmf")
async def telephony_dtmf_callback(
    request: Request,
    db: Session = Depends(get_db),
    x_webhook_signature: Optional[str] = Header(default=None),
):
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_webhook_signature):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature.",
        )

    payload = TelephonyDtmfWebhookPayload.model_validate_json(raw_body)
    return webhook_service.process_dtmf(
        db=db,
        provider_call_id=payload.provider_call_id,
        digits=payload.digits,
    )

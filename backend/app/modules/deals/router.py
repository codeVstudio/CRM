from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Deal, Company, PipelineStage, User
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.rbac import filter_fields_for_role, require_module_write, resolve_user_role, has_permission

router = APIRouter()


class DealCreatePayload(BaseModel):
    title: str
    company_id: Optional[int] = None
    contact_id: Optional[int] = None
    stage: str = "discovery"
    value: int = 250000
    currency: str = "INR"
    probability: Optional[int] = None
    expected_close_date: Optional[datetime] = None
    custom_fields: dict[str, Any] = {}


class DealStageMovePayload(BaseModel):
    stage: str
    win_loss_reason: Optional[str] = None


def _serialize_deal(d: Deal, db: Session, user: User) -> dict:
    now = datetime.now(timezone.utc)
    entered = d.stage_entered_at or d.created_at or now
    if entered.tzinfo is None:
        entered = entered.replace(tzinfo=timezone.utc)
    stage_age_days = max(0, (now - entered).days)

    act = d.last_activity_at or d.created_at or now
    if act.tzinfo is None:
        act = act.replace(tzinfo=timezone.utc)
    recency_days = max(0, (now - act).days)

    stage_cfg = db.query(PipelineStage).filter(PipelineStage.slug == d.stage).first()
    max_age = stage_cfg.max_age_days if stage_cfg else 14
    stage_warning = d.stage not in ("won", "lost") and stage_age_days > max_age

    val_pts = 25 if d.value >= 500000 else 18 if d.value >= 200000 else 12
    health_score = max(10, min(100, int(35 - recency_days * 2.5 + 25 - stage_age_days * 0.8 + val_pts + 15)))
    comp = db.query(Company).filter(Company.id == d.company_id).first() if d.company_id else None

    nba = (
        "Schedule kickoff & issue Milestone 1 invoice" if d.stage == "won"
        else "Send Loom walkthrough & confirm sign-off" if d.stage == "proposal"
        else "Share Project Brief intake link" if d.stage == "discovery"
        else "Follow up with decision maker"
    )

    payload = {
        "id": d.id,
        "title": d.title,
        "company_id": d.company_id,
        "company_name": comp.name if comp else None,
        "contact_id": d.contact_id,
        "owner_id": d.owner_id,
        "stage": d.stage,
        "value": d.value,
        "currency": d.currency,
        "probability": d.probability,
        "weighted_value": round(d.value * (d.probability / 100.0)),
        "health_score": health_score,
        "stage_age_days": stage_age_days,
        "stage_warning": stage_warning,
        "next_best_action": nba,
        "expected_close_date": d.expected_close_date,
        "win_loss_reason": d.win_loss_reason,
        "created_at": d.created_at,
        "updated_at": d.updated_at,
    }
    return filter_fields_for_role(payload, user)


@router.get("")
def list_deals(
    stage: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    if resolve_user_role(current_user) != "super_admin" and not has_permission(db, current_user, "deals.view"):
        raise HTTPException(status_code=403, detail="Missing required permission: 'deals.view'.")
    q = db.query(Deal)
    if stage:
        q = q.filter(Deal.stage == stage)
    rows = q.order_by(Deal.created_at.desc()).all()
    return [_serialize_deal(d, db, current_user) for d in rows]


@router.post("")
def create_deal(
    payload: DealCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_module_write("deals")),
):
    stage_cfg = db.query(PipelineStage).filter(PipelineStage.slug == payload.stage).first()
    prob = payload.probability if payload.probability is not None else (stage_cfg.probability if stage_cfg else 25)
    deal = Deal(
        title=payload.title,
        company_id=payload.company_id,
        contact_id=payload.contact_id,
        owner_id=current_user.id,
        stage=payload.stage,
        value=payload.value,
        currency=payload.currency,
        probability=prob,
        expected_close_date=payload.expected_close_date,
        custom_fields=payload.custom_fields,
    )
    db.add(deal)
    db.commit()
    db.refresh(deal)
    record_audit_log(db, actor_id=current_user.id, action="create", entity_type="deal", entity_id=deal.id, company_id=deal.company_id)
    db.commit()
    return _serialize_deal(deal, db, current_user)


@router.patch("/{deal_id}/stage")
def move_deal_stage(
    deal_id: int,
    payload: DealStageMovePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_module_write("deals")),
):
    deal = db.query(Deal).filter(Deal.id == deal_id).first()
    if not deal:
        raise HTTPException(status_code=404, detail="Deal not found")
    if payload.stage == "lost" and not (payload.win_loss_reason and payload.win_loss_reason.strip()):
        raise HTTPException(status_code=400, detail="A reason is required when marking a deal as lost.")
    stage_cfg = db.query(PipelineStage).filter(PipelineStage.slug == payload.stage).first()
    deal.stage = payload.stage
    deal.stage_entered_at = datetime.now(timezone.utc)
    deal.last_activity_at = datetime.now(timezone.utc)
    if stage_cfg:
        deal.probability = stage_cfg.probability
    if payload.win_loss_reason:
        deal.win_loss_reason = payload.win_loss_reason
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="move_stage",
        entity_type="deal",
        entity_id=deal.id,
        details={"stage": payload.stage, "reason": payload.win_loss_reason},
    )
    db.commit()
    db.refresh(deal)
    return _serialize_deal(deal, db, current_user)


@router.get("/forecast")
def deal_forecast(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    if resolve_user_role(current_user) != "super_admin":
        raise HTTPException(status_code=403, detail="Not permitted to access revenue forecast.")
    deals = db.query(Deal).all()
    by_stage: dict[str, dict] = {}
    total_pipeline = 0
    total_weighted = 0
    won_total = 0
    for d in deals:
        weighted = round(d.value * (d.probability / 100.0))
        if d.stage == "won":
            won_total += d.value
        elif d.stage != "lost":
            total_pipeline += d.value
            total_weighted += weighted
        bucket = by_stage.setdefault(d.stage, {"stage": d.stage, "count": 0, "value": 0, "weighted": 0})
        bucket["count"] += 1
        bucket["value"] += d.value
        bucket["weighted"] += weighted

    return {
        "total_pipeline": total_pipeline,
        "total_weighted": total_weighted,
        "won_total": won_total,
        "stages": list(by_stage.values()),
    }

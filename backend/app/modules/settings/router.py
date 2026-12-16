from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    User,
    SystemSetting,
    PipelineStage,
    LeadScoringRule,
    CustomFieldDefinition,
    SavedView,
)
from app.api import deps
from app.shared.rbac import require_roles
from app.shared.audit import record_audit_log

router = APIRouter()


class SettingBatch(BaseModel):
    category: str = "general"
    settings: dict[str, Any]


class PipelineStagePayload(BaseModel):
    name: str
    slug: str
    order_index: int = 0
    probability: int = 20
    color: str = "#0066FF"
    max_age_days: int = 14
    is_won: bool = False
    is_lost: bool = False


class ScoringRulePayload(BaseModel):
    name: str
    field: str
    operator: str = "exists"
    value: Optional[str] = None
    points: int = 10
    is_active: bool = True


class CustomFieldPayload(BaseModel):
    entity_type: str
    name: str
    label: str
    field_type: str = "text"
    options: list[str] = []
    required: bool = False


class SavedViewPayload(BaseModel):
    entity_type: str
    name: str
    filters: dict[str, Any] = {}


@router.get("/system")
def get_system_settings(db: Session = Depends(get_db)):
    rows = db.query(SystemSetting).all()
    defaults: dict[str, Any] = {
        "company_name": "codeVstudio",
        "accent_color": "#0066FF",
        "wallpaper_dim": 82,
        "default_currency": "INR",
        "default_tax_rate": 18.0,
        "invoice_prefix": "INV-2026-",
    }
    for r in rows:
        defaults[r.key] = r.value
    return defaults


@router.put("/system")
def update_system_settings(
    payload: SettingBatch,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    for key, val in payload.settings.items():
        existing = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if existing:
            existing.value = val
            existing.category = payload.category
        else:
            db.add(SystemSetting(category=payload.category, key=key, value=val))
    record_audit_log(
        db,
        actor_id=admin.id,
        action="update",
        entity_type="system_settings",
        details={"keys": list(payload.settings.keys())},
    )
    db.commit()
    return get_system_settings(db)


@router.get("/pipeline-stages")
def list_pipeline_stages(db: Session = Depends(get_db)):
    stages = db.query(PipelineStage).order_by(PipelineStage.order_index.asc()).all()
    if not stages:
        defaults = [
            PipelineStage(name="Discovery", slug="discovery", order_index=1, probability=20, color="#0066FF", max_age_days=10),
            PipelineStage(name="Briefing", slug="briefing", order_index=2, probability=40, color="#00AAFF", max_age_days=10),
            PipelineStage(name="Proposal Sent", slug="proposal", order_index=3, probability=65, color="#3B82F6", max_age_days=7),
            PipelineStage(name="Negotiation", slug="negotiation", order_index=4, probability=85, color="#0050FF", max_age_days=7),
            PipelineStage(name="Won", slug="won", order_index=5, probability=100, color="#059669", max_age_days=30, is_won=True),
            PipelineStage(name="Lost", slug="lost", order_index=6, probability=0, color="#DC2626", max_age_days=30, is_lost=True),
        ]
        for s in defaults:
            db.add(s)
        db.commit()
        stages = db.query(PipelineStage).order_by(PipelineStage.order_index.asc()).all()
    return stages


@router.post("/pipeline-stages")
def create_pipeline_stage(
    payload: PipelineStagePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    stage = PipelineStage(**payload.model_dump())
    db.add(stage)
    db.flush()
    record_audit_log(db, actor_id=admin.id, action="create", entity_type="pipeline_stage", entity_id=stage.id, details=payload.model_dump())
    db.commit()
    db.refresh(stage)
    return stage


@router.delete("/pipeline-stages/{stage_id}")
def delete_pipeline_stage(
    stage_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    stage = db.query(PipelineStage).filter(PipelineStage.id == stage_id).first()
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")
    db.delete(stage)
    record_audit_log(db, actor_id=admin.id, action="delete", entity_type="pipeline_stage", entity_id=stage_id)
    db.commit()
    return {"deleted": True}


@router.get("/scoring-rules")
def list_scoring_rules(db: Session = Depends(get_db)):
    rules = db.query(LeadScoringRule).all()
    if not rules:
        defaults = [
            LeadScoringRule(name="Has Company Website", field="website_url", operator="exists", points=20),
            LeadScoringRule(name="Has Direct Email", field="email", operator="exists", points=20),
            LeadScoringRule(name="Estimated Value >= ₹2L", field="estimated_value", operator="gte", value="200000", points=30),
            LeadScoringRule(name="Referral / Inbound Source", field="source", operator="contains", value="website", points=15),
        ]
        for r in defaults:
            db.add(r)
        db.commit()
        rules = db.query(LeadScoringRule).all()
    return rules


@router.post("/scoring-rules")
def create_scoring_rule(
    payload: ScoringRulePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    rule = LeadScoringRule(**payload.model_dump())
    db.add(rule)
    db.flush()
    record_audit_log(db, actor_id=admin.id, action="create", entity_type="scoring_rule", entity_id=rule.id)
    db.commit()
    db.refresh(rule)
    return rule


@router.get("/custom-fields")
def list_custom_fields(entity_type: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(CustomFieldDefinition)
    if entity_type:
        q = q.filter(CustomFieldDefinition.entity_type == entity_type)
    return q.all()


@router.post("/custom-fields")
def create_custom_field(
    payload: CustomFieldPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    cf = CustomFieldDefinition(**payload.model_dump())
    db.add(cf)
    db.flush()
    record_audit_log(db, actor_id=admin.id, action="create", entity_type="custom_field", entity_id=cf.id, details=payload.model_dump())
    db.commit()
    db.refresh(cf)
    return cf


@router.delete("/custom-fields/{field_id}")
def delete_custom_field(
    field_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(["admin"])),
):
    cf = db.query(CustomFieldDefinition).filter(CustomFieldDefinition.id == field_id).first()
    if not cf:
        raise HTTPException(status_code=404, detail="Custom field not found")
    db.delete(cf)
    db.commit()
    return {"deleted": True}


@router.get("/saved-views")
def list_saved_views(
    entity_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    q = db.query(SavedView).filter(SavedView.user_id == current_user.id)
    if entity_type:
        q = q.filter(SavedView.entity_type == entity_type)
    return q.all()


@router.post("/saved-views")
def create_saved_view(
    payload: SavedViewPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    view = SavedView(**payload.model_dump(), user_id=current_user.id)
    db.add(view)
    db.commit()
    db.refresh(view)
    return view

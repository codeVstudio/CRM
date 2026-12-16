from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import RetentionRecord, Company, User
from app.api import deps
from app.shared.audit import record_audit_log

router = APIRouter()


class RetentionCreate(BaseModel):
    company_id: int
    contract_id: Optional[int] = None
    kind: str = "renewal"
    title: str
    renewal_date: Optional[datetime] = None
    arr_value: int = 0
    nps_score: Optional[int] = None
    feedback: Optional[str] = None
    status: str = "upcoming"


@router.get("")
def list_retention(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    rows = db.query(RetentionRecord).order_by(RetentionRecord.created_at.desc()).all()
    out = []
    for r in rows:
        comp = db.query(Company).filter(Company.id == r.company_id).first()
        out.append({
            "id": r.id,
            "company_id": r.company_id,
            "company_name": comp.name if comp else "Client",
            "kind": r.kind,
            "title": r.title,
            "renewal_date": r.renewal_date,
            "arr_value": r.arr_value,
            "nps_score": r.nps_score,
            "feedback": r.feedback,
            "status": r.status,
            "created_at": r.created_at,
        })
    return out


@router.post("")
def create_retention(
    payload: RetentionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    rec = RetentionRecord(**payload.model_dump())
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="retention", entity_id=rec.id, company_id=rec.company_id)
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/{record_id}")
def update_retention(
    record_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    rec = db.query(RetentionRecord).filter(RetentionRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Retention record not found")
    for k in ["status", "nps_score", "feedback", "arr_value", "renewal_date"]:
        if k in payload:
            setattr(rec, k, payload[k])
    record_audit_log(db, actor_id=user.id, action="update", entity_type="retention", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec

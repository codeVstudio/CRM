import hashlib
import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, ApiKey, AuditLog, Company, Deal, Lead, Project, Invoice
from app.shared.rbac import require_super_admin, require_admin_or_super_admin, assert_can_manage_user, ROLE_MATRIX, VALID_ROLES
from app.shared.rbac_catalog import ensure_rbac_seeded
from app.shared.audit import record_audit_log

router = APIRouter()


class RoleUpdatePayload(BaseModel):
    role: str
    is_admin: Optional[bool] = None
    capacity_hours_per_week: Optional[int] = None
    hourly_rate: Optional[int] = None


class ApiKeyCreate(BaseModel):
    name: str


@router.get("/permissions")
def get_permissions_matrix(_: User = Depends(require_super_admin)):
    return {"roles": sorted(VALID_ROLES), "matrix": ROLE_MATRIX}


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: RoleUpdatePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin_or_super_admin),
):
    roles_by_slug = ensure_rbac_seeded(db)
    role_obj = roles_by_slug.get(payload.role.strip().lower())
    if not role_obj:
        raise HTTPException(status_code=400, detail=f"Invalid role: {payload.role}.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_can_manage_user(
        admin,
        user,
        new_role=role_obj.slug,
        new_is_admin=payload.is_admin,
    )
    user.role = role_obj.slug
    user.role_id = role_obj.id
    user.permissions_version = (user.permissions_version or 1) + 1
    if payload.is_admin is not None:
        user.is_admin = payload.is_admin
    else:
        user.is_admin = role_obj.slug == "super_admin"
    if payload.capacity_hours_per_week is not None:
        user.capacity_hours_per_week = payload.capacity_hours_per_week
    if payload.hourly_rate is not None:
        user.hourly_rate = payload.hourly_rate
    record_audit_log(
        db,
        actor_id=admin.id,
        action="update_role",
        entity_type="user",
        entity_id=user.id,
        details={"role": user.role, "role_name": role_obj.name, "is_admin": user.is_admin},
    )
    db.commit()
    return {"id": user.id, "role": user.role, "role_id": role_obj.id, "role_name": role_obj.name, "is_admin": user.is_admin}


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = 100,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "actor_id": l.actor_id,
            "company_id": l.company_id,
            "details": l.details,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/api-keys")
def list_api_keys(
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    keys = db.query(ApiKey).order_by(ApiKey.created_at.desc()).all()
    return [
        {
            "id": k.id,
            "name": k.name,
            "key_prefix": k.key_prefix,
            "is_active": k.is_active,
            "created_at": k.created_at,
        }
        for k in keys
    ]


@router.post("/api-keys")
def create_api_key(
    payload: ApiKeyCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    raw_key = f"cv_{secrets.token_urlsafe(24)}"
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
    item = ApiKey(
        name=payload.name,
        key_prefix=raw_key[:10],
        key_hash=key_hash,
        created_by=admin.id,
    )
    db.add(item)
    record_audit_log(db, actor_id=admin.id, action="create", entity_type="api_key", details={"name": payload.name})
    db.commit()
    db.refresh(item)
    return {"id": item.id, "name": item.name, "key_prefix": item.key_prefix, "secret": raw_key}


@router.delete("/api-keys/{key_id}")
def revoke_api_key(
    key_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    item = db.query(ApiKey).filter(ApiKey.id == key_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="API key not found")
    item.is_active = False
    record_audit_log(db, actor_id=admin.id, action="revoke", entity_type="api_key", entity_id=key_id)
    db.commit()
    return {"revoked": True}


@router.get("/export")
def export_workspace_data(
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    record_audit_log(db, actor_id=admin.id, action="export", entity_type="workspace")
    db.commit()
    return {
        "counts": {
            "companies": db.query(Company).count(),
            "leads": db.query(Lead).count(),
            "deals": db.query(Deal).count(),
            "projects": db.query(Project).count(),
            "invoices": db.query(Invoice).count(),
        },
        "companies": [{"id": c.id, "name": c.name, "industry": c.industry} for c in db.query(Company).all()],
        "leads": [{"id": l.id, "business_name": l.business_name, "stage": l.acquisition_stage} for l in db.query(Lead).all()],
        "deals": [{"id": d.id, "title": d.title, "stage": d.stage, "value": d.value} for d in db.query(Deal).all()],
    }


@router.post("/backup")
def trigger_backup(
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    record_audit_log(db, actor_id=admin.id, action="backup", entity_type="workspace")
    db.commit()
    return {"status": "completed", "message": "Workspace backup snapshot recorded."}

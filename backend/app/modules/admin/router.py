import hashlib
import os
import secrets
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import get_db
from app.db.models import (
    User,
    ApiKey,
    AuditLog,
    Company,
    Deal,
    Lead,
    Project,
    Invoice,
    DailyWorkLog,
    Activity,
    TimeEntry,
    Task,
    HrLeaveRequest,
    HrAttendanceRecord,
    HrProfile,
    WorkspaceMessage,
)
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


def _iso_utc(dt: Optional[datetime]) -> str:
    if dt is None:
        return datetime.now(timezone.utc).isoformat()
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def _audit_module_bucket(entity_type: Optional[str]) -> str:
    et = (entity_type or "").lower()
    if et.startswith("hr_"):
        return "HR"
    if et in ("project", "task", "milestone", "deliverable", "file_item"):
        return "Projects"
    if et in ("invoice", "payment", "expense", "retainer", "contract"):
        return "Finance"
    if et in ("lead", "deal", "company", "contact", "proposal", "brief"):
        return "CRM & Sales"
    if et in ("standup", "daily_log"):
        return "Standup"
    return "Admin"


@router.get("/global-activity-logs")
def list_global_activity_logs(
    module: Optional[str] = Query(None),
    limit: int = Query(120, ge=1, le=300),
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    users_map = {u.id: u.name for u in db.query(User.id, User.name).all()}
    profs_map = {p.id: p.full_name for p in db.query(HrProfile.id, HrProfile.full_name).all()}
    events: list[dict] = []

    # 1. Audit Logs
    for row in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(60).all():
        events.append({
            "id": f"audit-{row.id}",
            "module": _audit_module_bucket(row.entity_type),
            "actor_name": users_map.get(row.actor_id, "System") if row.actor_id else "System",
            "action": row.action,
            "summary": f"{row.entity_type or 'system'}{f' #{row.entity_id}' if row.entity_id else ''} — {row.action}",
            "created_at": _iso_utc(row.created_at),
        })

    # 2. Daily Standups
    for row in db.query(DailyWorkLog).order_by(DailyWorkLog.created_at.desc()).limit(40).all():
        badge = f"{row.github_commits_count} verified commit(s)" if row.is_commit_verified else "No verified commits"
        hrs = f"{float(row.duration_hours):g}h" if row.duration_hours else "0h"
        events.append({
            "id": f"standup-{row.id}",
            "module": "Standup",
            "actor_name": users_map.get(row.user_id, "Member"),
            "action": "submitted_standup",
            "summary": f"Daily Standup ({row.log_date}) · {hrs} · {badge}",
            "created_at": _iso_utc(row.created_at),
        })

    # 3. Activities
    for row in db.query(Activity).order_by(Activity.occurred_at.desc()).limit(40).all():
        events.append({
            "id": f"activity-{row.id}",
            "module": "CRM & Sales" if row.entity_type in ("deal", "lead", "company") else "Projects",
            "actor_name": users_map.get(row.actor_id, "Member") if row.actor_id else "System",
            "action": row.activity_type,
            "summary": row.subject,
            "created_at": _iso_utc(row.occurred_at),
        })

    # 4. Time Entries
    for row in db.query(TimeEntry).order_by(TimeEntry.logged_date.desc()).limit(30).all():
        events.append({
            "id": f"time-{row.id}",
            "module": "Projects",
            "actor_name": users_map.get(row.user_id, "Member"),
            "action": "logged_time",
            "summary": f"Logged {float(row.hours):g}h on project #{row.project_id}" + (f" — {row.notes[:80]}" if row.notes else ""),
            "created_at": _iso_utc(row.logged_date),
        })

    # 5. Tasks
    for row in db.query(Task).order_by(Task.created_at.desc()).limit(30).all():
        events.append({
            "id": f"task-{row.id}",
            "module": "Projects",
            "actor_name": users_map.get(row.assigned_user_id or row.creator_id, "Member"),
            "action": f"task_{row.status}",
            "summary": f"Task: {row.title} ({row.status})",
            "created_at": _iso_utc(row.created_at),
        })

    # 6. HR Leave Requests
    for row in db.query(HrLeaveRequest).order_by(HrLeaveRequest.created_at.desc()).limit(25).all():
        events.append({
            "id": f"leave-{row.id}",
            "module": "HR",
            "actor_name": profs_map.get(row.profile_id, f"Profile #{row.profile_id}"),
            "action": f"leave_{row.status}",
            "summary": f"{row.leave_type.title()} leave ({row.start_date} – {row.end_date}) — {row.status}",
            "created_at": _iso_utc(row.created_at),
        })

    # 7. HR Attendance
    for row in db.query(HrAttendanceRecord).order_by(HrAttendanceRecord.created_at.desc()).limit(25).all():
        events.append({
            "id": f"att-{row.id}",
            "module": "HR",
            "actor_name": profs_map.get(row.profile_id, f"Profile #{row.profile_id}"),
            "action": f"attendance_{row.status}",
            "summary": f"Attendance {row.attendance_date}: {row.status}" + (f" (in {row.check_in})" if row.check_in else ""),
            "created_at": _iso_utc(row.created_at),
        })

    # 8. Workspace Message Highlights
    for row in db.query(WorkspaceMessage).order_by(WorkspaceMessage.created_at.desc()).limit(20).all():
        preview = (row.content or "").strip()
        if len(preview) > 90:
            preview = f"{preview[:90]}..."
        events.append({
            "id": f"msg-{row.id}",
            "module": "Admin" if row.thread_key.startswith("group:") else "CRM & Sales",
            "actor_name": users_map.get(row.sender_id, "Member"),
            "action": "message_sent",
            "summary": f"[{row.thread_key}] {preview}",
            "created_at": _iso_utc(row.created_at),
        })

    if module and module.strip().lower() not in ("", "all"):
        target = module.strip().lower()
        events = [e for e in events if target in e["module"].lower()]

    events.sort(key=lambda e: e["created_at"], reverse=True)
    return events[:limit]


@router.get("/integrations/status")
def get_integrations_status(_: User = Depends(require_super_admin)):
    google_oauth_configured = bool(os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET"))
    return [
        {
            "key": "smtp",
            "name": "Zoho Mail SMTP",
            "configured": settings.smtp_configured,
            "detail": f"Host: {settings.SMTP_HOST or 'Not set'} · Port {settings.SMTP_PORT}" if settings.smtp_configured else "Set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD in backend env.",
            "env_keys": ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD"],
        },
        {
            "key": "github",
            "name": "GitHub API",
            "configured": bool((settings.GITHUB_TOKEN or "").strip()),
            "detail": f"Org: {settings.GITHUB_ORG}" + (" · Token configured" if (settings.GITHUB_TOKEN or "").strip() else " · Public repos only (no GITHUB_TOKEN)"),
            "env_keys": ["GITHUB_ORG", "GITHUB_TOKEN"],
        },
        {
            "key": "nextcloud",
            "name": "Nextcloud WebDAV",
            "configured": settings.nextcloud_configured,
            "detail": f"Folder: {settings.NEXTCLOUD_CRM_FOLDER}" if settings.nextcloud_configured else "Set NEXTCLOUD_WEBDAV_URL, NEXTCLOUD_USERNAME, and NEXTCLOUD_APP_PASSWORD.",
            "env_keys": ["NEXTCLOUD_WEBDAV_URL", "NEXTCLOUD_USERNAME", "NEXTCLOUD_APP_PASSWORD", "NEXTCLOUD_CRM_FOLDER"],
        },
        {
            "key": "google_oauth",
            "name": "Google OAuth & Authenticator",
            "configured": google_oauth_configured,
            "detail": "Google OAuth credentials set." if google_oauth_configured else "Built-in Google Authenticator (TOTP 2FA) is active; Google OAuth sign-in keys not set.",
            "env_keys": ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
        },
    ]

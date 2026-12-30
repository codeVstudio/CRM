from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Activity, Task, Deal, User
from app.api import deps
from app.common.notifications import notify_roles, send_notification
from app.shared.audit import record_audit_log
from app.shared.rbac import require_permission, require_hr_or_super_admin, resolve_user_role

router = APIRouter()


class ActivityPayload(BaseModel):
    entity_type: str = "company"
    entity_id: int
    company_id: Optional[int] = None
    activity_type: str = "note"
    subject: str
    body: Optional[str] = None
    mentions: list[str] = []
    attachments: list[str] = []


class TaskPayload(BaseModel):
    title: str
    description: Optional[str] = None
    status: str = "todo"
    priority: str = "medium"
    due_date: Optional[datetime] = None
    reminder_at: Optional[datetime] = None
    recurrence: Optional[str] = None
    project_id: Optional[int] = None
    company_id: Optional[int] = None
    deal_id: Optional[int] = None
    assigned_user_id: Optional[int] = None


@router.get("/activities")
def list_activities(
    company_id: Optional[int] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("activities.view")),
):
    q = db.query(Activity)
    if resolve_user_role(current_user) == "user":
        q = q.filter(Activity.actor_id == current_user.id)
    if company_id:
        q = q.filter(Activity.company_id == company_id)
    if entity_type:
        q = q.filter(Activity.entity_type == entity_type)
    if entity_id:
        q = q.filter(Activity.entity_id == entity_id)
    rows = q.order_by(Activity.occurred_at.desc()).limit(100).all()
    res = []
    for a in rows:
        actor = db.query(User).filter(User.id == a.actor_id).first() if a.actor_id else None
        res.append({
            "id": a.id,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "company_id": a.company_id,
            "activity_type": a.activity_type,
            "subject": a.subject,
            "body": a.body,
            "mentions": a.mentions,
            "attachments": a.attachments,
            "actor_id": a.actor_id,
            "actor_name": actor.name if actor else "System",
            "occurred_at": a.occurred_at,
        })
    return res


@router.post("/activities")
def create_activity(
    payload: ActivityPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    act = Activity(**payload.model_dump(), actor_id=user.id)
    db.add(act)
    if payload.entity_type == "deal":
        deal = db.query(Deal).filter(Deal.id == payload.entity_id).first()
        if deal:
            deal.last_activity_at = datetime.now(timezone.utc)
    record_audit_log(db, actor_id=user.id, action="create", entity_type="activity", company_id=payload.company_id)
    db.commit()
    db.refresh(act)
    return {
        "id": act.id,
        "entity_type": act.entity_type,
        "entity_id": act.entity_id,
        "company_id": act.company_id,
        "activity_type": act.activity_type,
        "subject": act.subject,
        "body": act.body,
        "mentions": act.mentions,
        "attachments": act.attachments,
        "actor_id": act.actor_id,
        "actor_name": user.name,
        "occurred_at": act.occurred_at,
    }


@router.get("/tasks-v2")
def list_tasks_v2(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("tasks.view")),
):
    q = db.query(Task)
    if resolve_user_role(current_user) == "user":
        q = q.filter(
            (Task.assigned_user_id == current_user.id)
            | (Task.creator_id == current_user.id)
        )
    if status:
        q = q.filter(Task.status == status)
    if priority:
        q = q.filter(Task.priority == priority)
    rows = q.order_by(Task.created_at.desc()).all()
    out = []
    for t in rows:
        assignee = db.query(User).filter(User.id == t.assigned_user_id).first() if t.assigned_user_id else None
        out.append({
            "id": t.id,
            "title": t.title,
            "description": t.description,
            "status": t.status,
            "priority": t.priority,
            "due_date": t.due_date,
            "reminder_at": t.reminder_at,
            "recurrence": t.recurrence,
            "project_id": t.project_id,
            "company_id": t.company_id,
            "deal_id": t.deal_id,
            "assignee_id": t.assigned_user_id,
            "assignee_name": assignee.name if assignee else None,
            "created_at": t.created_at,
        })
    return out


@router.post("/tasks-v2")
def create_task_v2(
    payload: TaskPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("tasks.create")),
):
    t = Task(**payload.model_dump(), creator_id=user.id)
    db.add(t)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="task", entity_id=t.id, company_id=t.company_id)
    if t.assigned_user_id and t.assigned_user_id != user.id:
        send_notification(
            db,
            user_id=t.assigned_user_id,
            title="New task assigned",
            body=f"{user.name} assigned you: {t.title}",
            category="task",
            link="/tasks",
            commit=False,
        )
    db.commit()
    db.refresh(t)
    return t


@router.patch("/tasks-v2/{task_id}")
def update_task_v2(
    task_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("tasks.edit")),
):
    t = db.query(Task).filter(Task.id == task_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Task not found")
    prev_assignee = t.assigned_user_id
    prev_status = t.status
    for k in ["title", "description", "status", "priority", "due_date", "recurrence", "assigned_user_id"]:
        if k in payload:
            setattr(t, k, payload[k])
    record_audit_log(db, actor_id=user.id, action="update", entity_type="task", entity_id=t.id)
    if t.assigned_user_id and t.assigned_user_id != prev_assignee and t.assigned_user_id != user.id:
        send_notification(
            db,
            user_id=t.assigned_user_id,
            title="New task assigned",
            body=f"{user.name} assigned you: {t.title}",
            category="task",
            link="/tasks",
            commit=False,
        )
    if prev_status != "done" and t.status == "done":
        extra_ids = [t.creator_id] if t.creator_id else []
        notify_roles(
            db,
            role_slugs=["hr", "super_admin"],
            extra_user_ids=extra_ids,
            exclude_user_id=user.id,
            title="Task completed",
            body=f"{user.name} completed: {t.title}",
            category="task",
            link="/tasks",
            commit=False,
        )
    db.commit()
    db.refresh(t)
    return t

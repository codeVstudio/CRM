from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Activity, Task, Deal, User, HrOnboardingItem
from app.api import deps
from app.common.notifications import notify_roles, send_notification
from app.modules.hr.onboarding_sync import TASK_TO_ONBOARDING_STATUS, sync_onboarding_items_for_user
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
    parent_task_id: Optional[int] = None
    assigned_user_id: Optional[int] = None


def _serialize_task(
    t: Task,
    user_names: dict[int, str],
    parent_titles: dict[int, str],
    subtasks: Optional[list[dict]] = None,
) -> dict:
    return {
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
        "parent_task_id": t.parent_task_id,
        "parent_title": parent_titles.get(t.parent_task_id) if t.parent_task_id else None,
        "assignee_id": t.assigned_user_id,
        "assignee_name": user_names.get(t.assigned_user_id) if t.assigned_user_id else None,
        "created_at": t.created_at,
        "subtasks": subtasks if subtasks is not None else [],
    }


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
        sync_onboarding_items_for_user(db, current_user)
        q = q.filter(
            (Task.assigned_user_id == current_user.id)
            | (Task.creator_id == current_user.id)
        )
    if status:
        q = q.filter(Task.status == status)
    if priority:
        q = q.filter(Task.priority == priority)
    rows = q.order_by(Task.created_at.desc()).all()
    user_ids = {t.assigned_user_id for t in rows if t.assigned_user_id}
    user_names = (
        {u.id: u.name for u in db.query(User.id, User.name).filter(User.id.in_(user_ids)).all()}
        if user_ids
        else {}
    )
    parent_ids = {t.parent_task_id for t in rows if t.parent_task_id}
    parent_titles = (
        {p.id: p.title for p in db.query(Task.id, Task.title).filter(Task.id.in_(parent_ids)).all()}
        if parent_ids
        else {}
    )
    subtasks_by_parent: dict[int, list[dict]] = {}
    for t in sorted(rows, key=lambda item: item.created_at or datetime.min.replace(tzinfo=timezone.utc)):
        if t.parent_task_id is not None:
            subtasks_by_parent.setdefault(t.parent_task_id, []).append(
                _serialize_task(t, user_names, parent_titles, subtasks=[])
            )
    return [
        _serialize_task(
            t,
            user_names,
            parent_titles,
            subtasks=subtasks_by_parent.get(t.id, []) if t.parent_task_id is None else [],
        )
        for t in rows
    ]


@router.post("/tasks-v2")
def create_task_v2(
    payload: TaskPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("tasks.create")),
):
    role = resolve_user_role(user)
    clean_title = payload.title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Task title is required.")

    data = payload.model_dump()
    data["title"] = clean_title
    parent_title: Optional[str] = None

    if payload.parent_task_id is None:
        if role not in ("super_admin", "admin", "hr"):
            raise HTTPException(
                status_code=403,
                detail="Only HR or Co-Founders can create top-level tasks. Add a subtask inside an assigned task instead.",
            )
    else:
        parent = db.query(Task).filter(Task.id == payload.parent_task_id).first()
        if not parent:
            raise HTTPException(status_code=404, detail="Parent task not found.")
        if parent.parent_task_id is not None:
            raise HTTPException(
                status_code=400,
                detail="Subtasks can only be created under a top-level main task.",
            )
        parent_title = parent.title
        if role == "user":
            if parent.assigned_user_id != user.id and parent.creator_id != user.id:
                raise HTTPException(
                    status_code=403,
                    detail="You can only add subtasks to tasks assigned to you.",
                )
            data["project_id"] = parent.project_id
            data["company_id"] = parent.company_id
            data["deal_id"] = parent.deal_id
            data["assigned_user_id"] = user.id
        else:
            data["project_id"] = payload.project_id if payload.project_id is not None else parent.project_id
            data["company_id"] = payload.company_id if payload.company_id is not None else parent.company_id
            data["deal_id"] = payload.deal_id if payload.deal_id is not None else parent.deal_id
            if data.get("assigned_user_id") is None:
                data["assigned_user_id"] = parent.assigned_user_id or user.id

    t = Task(**data, creator_id=user.id)
    db.add(t)
    db.flush()
    record_audit_log(
        db,
        actor_id=user.id,
        action="create",
        entity_type="task",
        entity_id=t.id,
        company_id=t.company_id,
    )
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

    assignee_name: Optional[str] = None
    if t.assigned_user_id:
        assignee = db.query(User.name).filter(User.id == t.assigned_user_id).first()
        assignee_name = assignee[0] if assignee else None
    user_names = {t.assigned_user_id: assignee_name} if t.assigned_user_id and assignee_name else {}
    parent_titles = {t.parent_task_id: parent_title} if t.parent_task_id and parent_title else {}
    return _serialize_task(t, user_names, parent_titles, subtasks=[])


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
    role = resolve_user_role(user)
    if role == "user" and t.assigned_user_id != user.id and t.creator_id != user.id:
        raise HTTPException(status_code=403, detail="You can only update your own assigned tasks or subtasks.")

    prev_assignee = t.assigned_user_id
    prev_status = t.status
    allowed_fields = (
        ["title", "description", "status", "priority", "due_date", "recurrence"]
        if role == "user"
        else ["title", "description", "status", "priority", "due_date", "recurrence", "assigned_user_id"]
    )
    for k in allowed_fields:
        if k in payload:
            setattr(t, k, payload[k])

    linked_ob_items = db.query(HrOnboardingItem).filter(HrOnboardingItem.task_id == t.id).all()
    if linked_ob_items:
        for ob in linked_ob_items:
            if "title" in payload and payload["title"]:
                ob.title = str(payload["title"]).strip()
            if "status" in payload and payload["status"] in TASK_TO_ONBOARDING_STATUS:
                mapped = TASK_TO_ONBOARDING_STATUS[payload["status"]]
                ob.status = mapped
                if mapped == "completed":
                    ob.document_submitted = True
                elif mapped == "pending":
                    ob.document_submitted = False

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

from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.db.models import HrOnboardingItem, HrProfile, Project, Task, User

ONBOARDING_TO_TASK_STATUS: dict[str, str] = {
    "pending": "todo",
    "in_progress": "in_progress",
    "completed": "done",
}

TASK_TO_ONBOARDING_STATUS: dict[str, str] = {
    "todo": "pending",
    "in_progress": "in_progress",
    "done": "completed",
}


def parse_due_date(raw: Optional[str]) -> Optional[datetime]:
    if not raw or not raw.strip():
        return None
    text = raw.strip()
    try:
        if len(text) == 10:
            return datetime.strptime(text, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def resolve_project_for_profile(db: Session, prof: Optional[HrProfile]) -> Optional[Project]:
    if not prof or not prof.assigned_project or not prof.assigned_project.strip():
        return None
    return (
        db.query(Project)
        .filter(func.lower(Project.name) == prof.assigned_project.strip().lower())
        .first()
    )


def sync_onboarding_items_for_user(
    db: Session,
    user: User,
    prof: Optional[HrProfile] = None,
) -> int:
    """Idempotently backfill any unlinked HrOnboardingItem rows for user into tasks."""
    if prof is None:
        prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    if not prof or not prof.user_id:
        return 0

    unlinked = (
        db.query(HrOnboardingItem)
        .filter(
            HrOnboardingItem.profile_id == prof.id,
            HrOnboardingItem.task_id.is_(None),
        )
        .all()
    )
    if not unlinked:
        return 0

    existing_tasks = (
        db.query(Task)
        .filter(
            Task.assigned_user_id == user.id,
            Task.parent_task_id.is_(None),
        )
        .all()
    )
    by_title: dict[str, Task] = {}
    for t in existing_tasks:
        key = (t.title or "").strip().lower()
        if key and key not in by_title:
            by_title[key] = t

    proj = resolve_project_for_profile(db, prof)
    company_id = (proj.company_id if proj else None) or user.company_id
    changed = 0

    for ob in unlinked:
        key = (ob.title or "").strip().lower()
        matched = by_title.get(key)
        if matched:
            ob.task_id = matched.id
            changed += 1
            continue

        task = Task(
            title=ob.title.strip(),
            description=ob.notes,
            status=ONBOARDING_TO_TASK_STATUS.get(ob.status, "todo"),
            priority="medium",
            due_date=parse_due_date(ob.due_date),
            project_id=proj.id if proj else None,
            company_id=company_id,
            creator_id=prof.created_by or user.id,
            assigned_user_id=user.id,
        )
        db.add(task)
        db.flush()
        ob.task_id = task.id
        if key:
            by_title[key] = task
        changed += 1

    if changed:
        db.commit()
    return changed

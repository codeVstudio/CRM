from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Project, Milestone, Deliverable, TimeEntry, Company, User, Task, HrProfile
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.rbac import require_permission, resolve_user_role

router = APIRouter()


class TimeEntryPayload(BaseModel):
    task_id: Optional[int] = None
    hours: float
    billable: bool = True
    notes: Optional[str] = None


class ProjectUpdatePayload(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    health: Optional[str] = None
    github_repo: Optional[str] = None


@router.get("")
def list_projects_v2(db: Session = Depends(get_db), current_user: User = Depends(require_permission("projects.view"))):
    role = resolve_user_role(current_user)
    is_super = role == "super_admin"
    if role == "user":
        task_proj_ids = [
            row[0]
            for row in db.query(Task.project_id)
            .filter(Task.assigned_user_id == current_user.id, Task.project_id.isnot(None))
            .distinct()
            .all()
        ]
        filters = [Project.user_id == current_user.id]
        if current_user.company_id:
            filters.append(Project.company_id == current_user.company_id)
        if task_proj_ids:
            filters.append(Project.id.in_(task_proj_ids))
        hr_prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if hr_prof and hr_prof.assigned_project and hr_prof.assigned_project.strip():
            filters.append(func.lower(Project.name) == hr_prof.assigned_project.strip().lower())
        rows = db.query(Project).filter(or_(*filters)).order_by(Project.created_at.desc()).all()
    else:
        rows = db.query(Project).order_by(Project.created_at.desc()).all()
    out = []
    for p in rows:
        comp = db.query(Company).filter(Company.id == p.company_id).first()
        hours = sum(te.hours for te in db.query(TimeEntry).filter(TimeEntry.project_id == p.id).all())
        out.append({
            "id": p.id,
            "company_id": p.company_id,
            "company_name": comp.name if comp else None,
            "title": p.name,
            "description": p.description,
            "status": p.status,
            "health": p.health or "on_track",
            "budget": (p.budget or 0) if is_super else None,
            "actual_cost": (p.actual_cost or 0) if is_super else None,
            "logged_hours": round(hours, 1),
            "currency": p.currency or "INR",
            "github_repo": p.github_repo,
            "start_date": p.start_date,
            "due_date": p.deadline,
            "created_at": p.created_at,
        })
    return out


def user_can_access_project(db: Session, user: User, project: Project) -> bool:
    role = resolve_user_role(user)
    if role in ("super_admin", "admin", "hr"):
        return True
    if project.user_id == user.id:
        return True
    if user.company_id and project.company_id == user.company_id:
        return True
    has_task = (
        db.query(Task.id)
        .filter(Task.project_id == project.id, Task.assigned_user_id == user.id)
        .first()
    )
    if has_task:
        return True
    hr_prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    if hr_prof and hr_prof.assigned_project and hr_prof.assigned_project.strip():
        if hr_prof.assigned_project.strip().lower() == (project.name or "").strip().lower():
            return True
    return False


_user_can_access_project = user_can_access_project


@router.get("/{project_id}")
def get_project_detail_v2(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if not _user_can_access_project(db, current_user, proj):
        raise HTTPException(status_code=403, detail="Not authorized to view this project")

    role = resolve_user_role(current_user)
    is_super = role == "super_admin"
    comp = db.query(Company).filter(Company.id == proj.company_id).first()
    hours = sum(te.hours for te in db.query(TimeEntry).filter(TimeEntry.project_id == proj.id).all())
    tasks = db.query(Task).filter(Task.project_id == proj.id).order_by(Task.created_at.desc()).all()
    milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id == proj.id)
        .order_by(Milestone.display_order.asc(), Milestone.id.asc())
        .all()
    )
    deliverables = (
        db.query(Deliverable)
        .filter(Deliverable.project_id == proj.id)
        .order_by(Deliverable.id.desc())
        .all()
    )

    assignee_ids = {t.assigned_user_id for t in tasks if t.assigned_user_id}
    assignees = (
        {u.id: u.name for u in db.query(User.id, User.name).filter(User.id.in_(assignee_ids)).all()}
        if assignee_ids
        else {}
    )

    budget_val = (proj.budget or 0) if is_super else None
    actual_val = (proj.actual_cost or 0) if is_super else None
    profit_val = ((proj.budget or 0) - (proj.actual_cost or 0)) if is_super else None

    return {
        "id": proj.id,
        "company_id": proj.company_id,
        "company_name": comp.name if comp else None,
        "name": proj.name,
        "title": proj.name,
        "description": proj.description,
        "status": proj.status,
        "priority": proj.priority,
        "health": proj.health or "on_track",
        "budget": budget_val,
        "actual_cost": actual_val,
        "hourly_rate": None,
        "billed_amount": actual_val,
        "profit": profit_val,
        "logged_hours": round(hours, 1),
        "currency": proj.currency or "INR",
        "github_repo": proj.github_repo,
        "start_date": proj.start_date,
        "due_date": proj.deadline,
        "created_at": proj.created_at,
        "tasks": [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "priority": t.priority,
                "due_date": t.due_date,
                "assigned_user_id": t.assigned_user_id,
                "assignee_name": assignees.get(t.assigned_user_id) if t.assigned_user_id else None,
            }
            for t in tasks
        ],
        "milestones": [
            {
                "id": m.id,
                "name": m.name,
                "status": m.status,
                "display_order": m.display_order,
                "due_date": m.due_date,
                "approved_by_client": bool(m.approved_by_client),
            }
            for m in milestones
        ],
        "deliverables": [
            {
                "id": d.id,
                "title": d.title,
                "status": d.status,
                "submitted_at": d.submitted_at,
            }
            for d in deliverables
        ],
    }


@router.patch("/{project_id}")
def update_project_v2(
    project_id: int,
    payload: ProjectUpdatePayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("projects.edit")),
):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    data = payload.model_dump(exclude_unset=True)
    if "github_repo" in data:
        data["github_repo"] = (data["github_repo"] or "").strip() or None
    for k, v in data.items():
        setattr(proj, k, v)
    record_audit_log(
        db,
        actor_id=user.id,
        action="update",
        entity_type="project",
        entity_id=project_id,
        details={"fields": list(data.keys())},
    )
    db.commit()
    db.refresh(proj)
    return {
        "id": proj.id,
        "company_id": proj.company_id,
        "title": proj.name,
        "description": proj.description,
        "status": proj.status,
        "health": proj.health or "on_track",
        "github_repo": proj.github_repo,
    }


@router.get("/{project_id}/time")
def list_project_time(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_permission("projects.view"))):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if not _user_can_access_project(db, current_user, proj):
        raise HTTPException(status_code=403, detail="Not authorized to view this project")
    entries = db.query(TimeEntry).filter(TimeEntry.project_id == project_id).order_by(TimeEntry.logged_date.desc()).all()
    out = []
    for e in entries:
        u = db.query(User).filter(User.id == e.user_id).first()
        out.append({
            "id": e.id,
            "project_id": e.project_id,
            "task_id": e.task_id,
            "user_id": e.user_id,
            "user_name": u.name if u else "Member",
            "hours": e.hours,
            "billable": e.billable,
            "notes": e.notes,
            "logged_date": e.logged_date,
        })
    return out


@router.post("/{project_id}/time")
def log_project_time(
    project_id: int,
    payload: TimeEntryPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("projects.edit")),
):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    entry = TimeEntry(
        project_id=project_id,
        task_id=payload.task_id,
        user_id=user.id,
        hours=payload.hours,
        billable=payload.billable,
        notes=payload.notes,
    )
    db.add(entry)
    cost_delta = int(payload.hours * (user.hourly_rate or 2500))
    proj.actual_cost = (proj.actual_cost or 0) + cost_delta
    if proj.budget and proj.actual_cost > proj.budget:
        proj.health = "at_risk"
    record_audit_log(db, actor_id=user.id, action="log_time", entity_type="project", entity_id=project_id, details={"hours": payload.hours})
    db.commit()
    db.refresh(entry)
    return entry


@router.post("/milestones/{milestone_id}/approve")
def approve_milestone(
    milestone_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("projects.approve")),
):
    ms = db.query(Milestone).filter(Milestone.id == milestone_id).first()
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found")
    ms.approved_by_client = True
    ms.approved_at = datetime.now(timezone.utc)
    ms.status = "completed"
    record_audit_log(db, actor_id=user.id, action="approve_milestone", entity_type="milestone", entity_id=ms.id, company_id=ms.company_id)
    db.commit()
    return {"id": ms.id, "approved_by_client": True, "status": ms.status}

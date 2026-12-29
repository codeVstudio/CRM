from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import TimeEntry, Project, Task, User
from app.shared.audit import record_audit_log
from app.shared.csv_utils import build_csv_string
from app.shared.rbac import (
    resolve_user_role,
    has_permission,
    require_permission,
    require_hr_or_super_admin,
)

router = APIRouter()


class TimesheetCreatePayload(BaseModel):
    project_id: int
    task_id: Optional[int] = None
    hours: float = Field(gt=0, le=24)
    billable: bool = True
    notes: Optional[str] = None
    logged_date: Optional[str] = None  # YYYY-MM-DD


class TimesheetUpdatePayload(BaseModel):
    project_id: Optional[int] = None
    task_id: Optional[int] = None
    hours: Optional[float] = Field(default=None, gt=0, le=24)
    billable: Optional[bool] = None
    notes: Optional[str] = None
    logged_date: Optional[str] = None  # YYYY-MM-DD


def _parse_date_utc(raw: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not raw or not raw.strip():
        return None
    s = raw.strip()[:10]
    try:
        dt = datetime.strptime(s, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid date '{raw}'. Use YYYY-MM-DD.")
    if end_of_day:
        return dt.replace(hour=23, minute=59, second=59, tzinfo=timezone.utc)
    return dt.replace(hour=12, minute=0, second=0, tzinfo=timezone.utc)


def _calc_cost_delta(hours: float, hourly_rate: int) -> int:
    val = (Decimal(str(hours)) * Decimal(str(hourly_rate or 0))).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP
    )
    return int(val)


def _can_view_all(db: Session, user: User) -> bool:
    role = resolve_user_role(user)
    if role in ("super_admin", "admin", "hr"):
        return True
    return has_permission(db, user, "timesheets.view_sensitive")


def _serialize_entry(db: Session, entry: TimeEntry) -> dict:
    proj = db.query(Project).filter(Project.id == entry.project_id).first()
    task = db.query(Task).filter(Task.id == entry.task_id).first() if entry.task_id else None
    usr = db.query(User).filter(User.id == entry.user_id).first()
    return {
        "id": entry.id,
        "project_id": entry.project_id,
        "project_name": proj.name if proj else f"Project #{entry.project_id}",
        "task_id": entry.task_id,
        "task_title": task.title if task else None,
        "user_id": entry.user_id,
        "user_name": usr.name if usr else f"User #{entry.user_id}",
        "hours": float(entry.hours),
        "billable": bool(entry.billable),
        "notes": entry.notes or "",
        "logged_date": entry.logged_date.isoformat() if entry.logged_date else None,
    }


@router.get("")
def list_timesheets(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    project_id: Optional[int] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("timesheets.view")),
):
    q = db.query(TimeEntry)
    can_all = _can_view_all(db, current_user)
    if not can_all:
        q = q.filter(TimeEntry.user_id == current_user.id)
    elif user_id is not None:
        q = q.filter(TimeEntry.user_id == user_id)

    if project_id is not None:
        q = q.filter(TimeEntry.project_id == project_id)

    dt_start = _parse_date_utc(start_date, end_of_day=False)
    dt_end = _parse_date_utc(end_date, end_of_day=True)
    if dt_start:
        dt_start = dt_start.replace(hour=0, minute=0, second=0)
        q = q.filter(TimeEntry.logged_date >= dt_start)
    if dt_end:
        q = q.filter(TimeEntry.logged_date <= dt_end)

    rows = q.order_by(TimeEntry.logged_date.desc(), TimeEntry.id.desc()).limit(500).all()
    entries = [_serialize_entry(db, r) for r in rows]

    total_hours = sum((Decimal(str(r.hours)) for r in rows), Decimal("0"))
    billable_hours = sum((Decimal(str(r.hours)) for r in rows if r.billable), Decimal("0"))
    non_billable = total_hours - billable_hours

    return {
        "entries": entries,
        "can_view_all": can_all,
        "summary": {
            "total_hours": float(total_hours.quantize(Decimal("0.01"))),
            "billable_hours": float(billable_hours.quantize(Decimal("0.01"))),
            "non_billable_hours": float(non_billable.quantize(Decimal("0.01"))),
            "entry_count": len(entries),
        },
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_timesheet_entry(
    payload: TimesheetCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    proj = db.query(Project).filter(Project.id == payload.project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if payload.task_id is not None:
        task = db.query(Task).filter(Task.id == payload.task_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")

    logged_dt = _parse_date_utc(payload.logged_date) or datetime.now(timezone.utc)
    entry = TimeEntry(
        project_id=payload.project_id,
        task_id=payload.task_id,
        user_id=current_user.id,
        hours=payload.hours,
        billable=payload.billable,
        notes=payload.notes,
        logged_date=logged_dt,
    )
    db.add(entry)

    if payload.billable:
        delta = _calc_cost_delta(payload.hours, current_user.hourly_rate or 2500)
        proj.actual_cost = (proj.actual_cost or 0) + delta
        if proj.budget and proj.actual_cost > proj.budget:
            proj.health = "at_risk"

    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="create_timesheet",
        entity_type="time_entry",
        entity_id=entry.id,
        details={"project_id": entry.project_id, "hours": entry.hours, "billable": entry.billable},
    )
    db.commit()
    db.refresh(entry)
    return _serialize_entry(db, entry)


@router.patch("/{entry_id}")
def update_timesheet_entry(
    entry_id: int,
    payload: TimesheetUpdatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("timesheets.edit")),
):
    entry = db.query(TimeEntry).filter(TimeEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Timesheet entry not found")

    role = resolve_user_role(current_user)
    if entry.user_id != current_user.id and role not in ("super_admin", "admin"):
        raise HTTPException(status_code=403, detail="You can only edit your own timesheet entries.")

    owner = db.query(User).filter(User.id == entry.user_id).first()
    rate = (owner.hourly_rate if owner else None) or 2500

    old_proj = db.query(Project).filter(Project.id == entry.project_id).first()
    old_cost = _calc_cost_delta(entry.hours, rate) if entry.billable else 0

    data = payload.model_dump(exclude_unset=True)
    if "logged_date" in data:
        parsed = _parse_date_utc(data["logged_date"])
        if parsed:
            entry.logged_date = parsed
        data.pop("logged_date")
    if "project_id" in data and data["project_id"] is not None:
        new_proj_check = db.query(Project).filter(Project.id == data["project_id"]).first()
        if not new_proj_check:
            raise HTTPException(status_code=404, detail="Project not found")

    for k, v in data.items():
        setattr(entry, k, v)

    new_proj = db.query(Project).filter(Project.id == entry.project_id).first()
    new_cost = _calc_cost_delta(entry.hours, rate) if entry.billable else 0
    if old_proj and new_proj and old_proj.id == new_proj.id:
        old_proj.actual_cost = max(0, (old_proj.actual_cost or 0) + (new_cost - old_cost))
    else:
        if old_proj:
            old_proj.actual_cost = max(0, (old_proj.actual_cost or 0) - old_cost)
        if new_proj:
            new_proj.actual_cost = (new_proj.actual_cost or 0) + new_cost

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="update_timesheet",
        entity_type="time_entry",
        entity_id=entry.id,
    )
    db.commit()
    db.refresh(entry)
    return _serialize_entry(db, entry)


@router.delete("/{entry_id}")
def delete_timesheet_entry(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("timesheets.view")),
):
    entry = db.query(TimeEntry).filter(TimeEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Timesheet entry not found")

    role = resolve_user_role(current_user)
    is_owner = entry.user_id == current_user.id
    if not is_owner and role not in ("super_admin", "admin"):
        raise HTTPException(status_code=403, detail="You can only delete your own timesheet entries.")
    if not is_owner and not has_permission(db, current_user, "timesheets.delete"):
        raise HTTPException(status_code=403, detail="Missing permission: 'timesheets.delete'.")

    if entry.billable:
        owner = db.query(User).filter(User.id == entry.user_id).first()
        proj = db.query(Project).filter(Project.id == entry.project_id).first()
        if proj:
            delta = _calc_cost_delta(entry.hours, (owner.hourly_rate if owner else None) or 2500)
            proj.actual_cost = max(0, (proj.actual_cost or 0) - delta)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="delete_timesheet",
        entity_type="time_entry",
        entity_id=entry.id,
    )
    db.delete(entry)
    db.commit()
    return {"deleted": True, "id": entry_id}


@router.get("/export-csv")
def export_timesheets_csv(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    project_id: Optional[int] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("timesheets.view")),
):
    q = db.query(TimeEntry)
    can_all = _can_view_all(db, current_user)
    if not can_all:
        q = q.filter(TimeEntry.user_id == current_user.id)
    elif user_id is not None:
        q = q.filter(TimeEntry.user_id == user_id)
    if project_id is not None:
        q = q.filter(TimeEntry.project_id == project_id)
    dt_start = _parse_date_utc(start_date, end_of_day=False)
    dt_end = _parse_date_utc(end_date, end_of_day=True)
    if dt_start:
        q = q.filter(TimeEntry.logged_date >= dt_start.replace(hour=0, minute=0, second=0))
    if dt_end:
        q = q.filter(TimeEntry.logged_date <= dt_end)

    rows = [_serialize_entry(db, r) for r in q.order_by(TimeEntry.logged_date.desc()).all()]
    csv_text = build_csv_string(
        ["id", "date", "member", "project", "task", "hours", "billable", "notes"],
        [
            {
                "id": r["id"],
                "date": (r["logged_date"] or "")[:10],
                "member": r["user_name"],
                "project": r["project_name"],
                "task": r["task_title"] or "",
                "hours": r["hours"],
                "billable": "Yes" if r["billable"] else "No",
                "notes": r["notes"],
            }
            for r in rows
        ],
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=codevstudio-timesheets.csv"},
    )

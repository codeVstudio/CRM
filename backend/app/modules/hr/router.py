from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    User,
    HrCandidate,
    HrProfile,
    HrOnboardingItem,
    HrAttendanceRecord,
    HrLeaveRequest,
    HrEvaluation,
    HrInternshipProgress,
    HrHoliday,
    HrLearningResource,
    HrOffboardingRecord,
    DailyWorkLog,
    Task,
)
from app.api import deps
from app.common.notifications import notify_roles, send_notification
from app.core import security
from app.modules.hr.onboarding_sync import (
    ONBOARDING_TO_TASK_STATUS,
    parse_due_date,
    resolve_project_for_profile,
    sync_onboarding_items_for_user,
)
from app.shared.csv_utils import build_csv_string
from app.shared.rbac import require_hr_or_super_admin, resolve_user_role
from app.shared.audit import record_audit_log

router = APIRouter()
_IST = timezone(timedelta(hours=5, minutes=30))


# --- Schemas ---

class CandidateCreate(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    position: str
    stage: str = "applied"
    interview_at: Optional[datetime] = None
    feedback: Optional[str] = None
    notes: Optional[str] = None


class CandidateUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    position: Optional[str] = None
    stage: Optional[str] = None
    interview_at: Optional[datetime] = None
    feedback: Optional[str] = None
    notes: Optional[str] = None


class ProfileCreate(BaseModel):
    person_type: str = "employee"  # employee | intern
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    status: str = "active"
    mentor_name: Optional[str] = None
    assigned_project: Optional[str] = None
    team_name: Optional[str] = None
    github_username: Optional[str] = None
    github_repo: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    notes: Optional[str] = None
    create_user_account: bool = False
    password: Optional[str] = None


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    status: Optional[str] = None
    mentor_name: Optional[str] = None
    assigned_project: Optional[str] = None
    team_name: Optional[str] = None
    github_username: Optional[str] = None
    github_repo: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    notes: Optional[str] = None


class OnboardingCreate(BaseModel):
    profile_id: int
    title: str
    task_type: str = "task"
    status: str = "pending"
    document_submitted: bool = False
    due_date: Optional[str] = None
    notes: Optional[str] = None


class OnboardingUpdate(BaseModel):
    title: Optional[str] = None
    status: Optional[str] = None
    document_submitted: Optional[bool] = None
    due_date: Optional[str] = None
    notes: Optional[str] = None


class AttendanceCreate(BaseModel):
    profile_id: int
    attendance_date: str
    status: str = "present"
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    notes: Optional[str] = None


class LeaveCreate(BaseModel):
    profile_id: int
    leave_type: str = "casual"
    start_date: str
    end_date: str
    days: int = 1
    reason: Optional[str] = None


class LeaveReview(BaseModel):
    status: str  # approved | rejected


class EvaluationCreate(BaseModel):
    profile_id: int
    evaluation_type: str = "employee"
    period: str
    rating: int = 3
    feedback: Optional[str] = None
    status: str = "draft"


class EvaluationUpdate(BaseModel):
    period: Optional[str] = None
    rating: Optional[int] = None
    feedback: Optional[str] = None
    status: Optional[str] = None


class ProgressCreate(BaseModel):
    profile_id: int
    milestone_title: str
    task_completion_pct: int = 0
    mentor_feedback: Optional[str] = None
    status: str = "in_progress"
    review_date: Optional[str] = None


class ProgressUpdate(BaseModel):
    milestone_title: Optional[str] = None
    task_completion_pct: Optional[int] = None
    mentor_feedback: Optional[str] = None
    status: Optional[str] = None
    review_date: Optional[str] = None


# --- Helpers ---

def _profile_map(db: Session) -> dict[int, str]:
    return {p.id: p.full_name for p in db.query(HrProfile.id, HrProfile.full_name).all()}


def _require_profile(db: Session, profile_id: int) -> HrProfile:
    prof = db.query(HrProfile).filter(HrProfile.id == profile_id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="HR profile not found.")
    return prof


# --- Dashboard ---

@router.get("/dashboard")
def hr_dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    total_employees = db.query(HrProfile).filter(HrProfile.person_type == "employee").count()
    total_interns = db.query(HrProfile).filter(HrProfile.person_type == "intern").count()
    active_people = db.query(HrProfile).filter(HrProfile.status == "active").count()
    pending_candidates = db.query(HrCandidate).filter(HrCandidate.stage.in_(["applied", "screening", "interview"])).count()
    today_att = db.query(HrAttendanceRecord).filter(HrAttendanceRecord.attendance_date == today).all()
    pending_leaves = db.query(HrLeaveRequest).filter(HrLeaveRequest.status == "pending").count()
    pending_onboarding = db.query(HrOnboardingItem).filter(HrOnboardingItem.status != "completed").count()
    progress_rows = db.query(HrInternshipProgress).all()
    avg_progress = (
        round(sum(r.task_completion_pct for r in progress_rows) / len(progress_rows))
        if progress_rows
        else 0
    )

    return {
        "total_employees": total_employees,
        "total_interns": total_interns,
        "active_people": active_people,
        "pending_candidates": pending_candidates,
        "today_attendance": {
            "date": today,
            "present": sum(1 for a in today_att if a.status == "present"),
            "late": sum(1 for a in today_att if a.status == "late"),
            "absent": sum(1 for a in today_att if a.status == "absent"),
            "total": len(today_att),
        },
        "pending_leaves": pending_leaves,
        "pending_onboarding": pending_onboarding,
        "avg_internship_progress_pct": avg_progress,
    }


# --- Recruitment & Candidates ---

@router.get("/candidates")
def list_candidates(
    stage: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    q = db.query(HrCandidate)
    if stage:
        q = q.filter(HrCandidate.stage == stage)
    return q.order_by(HrCandidate.created_at.desc()).all()


@router.post("/candidates", status_code=status.HTTP_201_CREATED)
def create_candidate(
    payload: CandidateCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    item = HrCandidate(
        **payload.model_dump(),
        created_by=user.id,
    )
    item.email = payload.email.lower()
    db.add(item)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="hr_create_candidate", entity_type="hr_candidate", entity_id=item.id)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/candidates/{candidate_id}")
def update_candidate(
    candidate_id: int,
    payload: CandidateUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    item = db.query(HrCandidate).filter(HrCandidate.id == candidate_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Candidate not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    record_audit_log(db, actor_id=user.id, action="hr_update_candidate", entity_type="hr_candidate", entity_id=item.id)
    db.commit()
    db.refresh(item)
    return item


# --- Employee & Intern Profiles ---

@router.get("/profiles")
def list_profiles(
    person_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    q = db.query(HrProfile)
    if person_type in ("employee", "intern"):
        q = q.filter(HrProfile.person_type == person_type)
    if status_filter:
        q = q.filter(HrProfile.status == status_filter)
    if search and search.strip():
        term = f"%{search.strip()}%"
        q = q.filter(
            HrProfile.full_name.ilike(term)
            | HrProfile.email.ilike(term)
            | HrProfile.department.ilike(term)
            | HrProfile.team_name.ilike(term)
            | HrProfile.mentor_name.ilike(term)
        )
    profiles = q.order_by(HrProfile.created_at.desc()).all()
    out = []
    for p in profiles:
        prog_rows = db.query(HrInternshipProgress).filter(HrInternshipProgress.profile_id == p.id).all()
        avg_pct = round(sum(r.task_completion_pct for r in prog_rows) / len(prog_rows)) if prog_rows else 0
        prog_status = (
            "completed"
            if prog_rows and all(r.status == "completed" for r in prog_rows)
            else "in_progress"
            if prog_rows
            else "not_started"
        )
        out.append({
            "id": p.id,
            "user_id": p.user_id,
            "person_type": p.person_type,
            "full_name": p.full_name,
            "email": p.email,
            "phone": p.phone,
            "department": p.department,
            "designation": p.designation,
            "status": p.status,
            "mentor_name": p.mentor_name,
            "assigned_project": p.assigned_project,
            "team_name": p.team_name,
            "github_username": p.github_username,
            "github_repo": p.github_repo,
            "start_date": p.start_date,
            "end_date": p.end_date,
            "notes": p.notes,
            "progress_pct": avg_pct,
            "progress_status": prog_status,
            "created_at": p.created_at,
        })
    return out


@router.get("/profiles/{profile_id}/details")
def get_profile_details(
    profile_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    prof = _require_profile(db, profile_id)
    onboarding = db.query(HrOnboardingItem).filter(HrOnboardingItem.profile_id == profile_id).order_by(HrOnboardingItem.created_at.desc()).all()
    attendance = db.query(HrAttendanceRecord).filter(HrAttendanceRecord.profile_id == profile_id).order_by(HrAttendanceRecord.attendance_date.desc()).all()
    leaves = db.query(HrLeaveRequest).filter(HrLeaveRequest.profile_id == profile_id).order_by(HrLeaveRequest.created_at.desc()).all()
    evaluations = db.query(HrEvaluation).filter(HrEvaluation.profile_id == profile_id).order_by(HrEvaluation.created_at.desc()).all()
    progress = db.query(HrInternshipProgress).filter(HrInternshipProgress.profile_id == profile_id).order_by(HrInternshipProgress.created_at.desc()).all()
    avg_pct = round(sum(r.task_completion_pct for r in progress) / len(progress)) if progress else 0
    return {
        "profile": prof,
        "summary": {
            "avg_progress_pct": avg_pct,
            "attendance_count": len(attendance),
            "leave_count": len(leaves),
            "evaluation_count": len(evaluations),
            "onboarding_completed": sum(1 for o in onboarding if o.status == "completed"),
            "onboarding_total": len(onboarding),
        },
        "onboarding": onboarding,
        "attendance": attendance,
        "leaves": leaves,
        "evaluations": evaluations,
        "progress": progress,
    }


@router.post("/profiles", status_code=status.HTTP_201_CREATED)
def create_profile(
    payload: ProfileCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    if payload.person_type not in ("employee", "intern"):
        raise HTTPException(status_code=400, detail="person_type must be 'employee' or 'intern'.")
    email = payload.email.lower()
    if db.query(HrProfile).filter(HrProfile.email == email).first():
        raise HTTPException(status_code=409, detail="An HR profile with this email already exists.")

    try:
        existing_user = db.query(User).filter(User.email == email).first()
        linked_user_id: Optional[int] = existing_user.id if existing_user else None

        if payload.create_user_account:
            if existing_user:
                raise HTTPException(status_code=409, detail="A user account with this email already exists.")
            if not payload.password:
                raise HTTPException(status_code=400, detail="Password is required to create a login account.")
            # Always creates standard 'user' account — HR cannot create Super Admin or HR
            new_user = User(
                email=email,
                name=payload.full_name,
                hashed_password=security.get_password_hash(payload.password),
                role="user",
                is_admin=False,
                status="active",
                phone=payload.phone,
                modules=[],
            )
            db.add(new_user)
            db.flush()
            linked_user_id = new_user.id

        prof = HrProfile(
            user_id=linked_user_id,
            person_type=payload.person_type,
            full_name=payload.full_name,
            email=email,
            phone=payload.phone,
            department=payload.department,
            designation=payload.designation,
            status=payload.status,
            mentor_name=payload.mentor_name,
            assigned_project=payload.assigned_project,
            team_name=(payload.team_name or "").strip() or None,
            github_username=(payload.github_username or "").strip().lstrip("@") or None,
            github_repo=(payload.github_repo or "").strip() or None,
            start_date=payload.start_date,
            end_date=payload.end_date,
            notes=payload.notes,
            history=[{"event": "created", "at": datetime.now(timezone.utc).isoformat(), "by": actor.name}],
            created_by=actor.id,
        )
        db.add(prof)
        db.flush()
        record_audit_log(db, actor_id=actor.id, action="hr_create_profile", entity_type="hr_profile", entity_id=prof.id)
        if prof.user_id and prof.user_id != actor.id and prof.assigned_project and prof.assigned_project.strip():
            send_notification(
                db,
                user_id=prof.user_id,
                title="Assigned to project",
                body=f"You were added to project: {prof.assigned_project.strip()}",
                category="project",
                link="/projects",
                commit=False,
            )
        db.commit()
        db.refresh(prof)
        return prof
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


@router.patch("/profiles/{profile_id}")
def update_profile(
    profile_id: int,
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    prof = _require_profile(db, profile_id)
    prev_project = (prof.assigned_project or "").strip()
    data = payload.model_dump(exclude_unset=True)
    if "github_username" in data:
        data["github_username"] = (data["github_username"] or "").strip().lstrip("@") or None
    if "github_repo" in data:
        data["github_repo"] = (data["github_repo"] or "").strip() or None
    if "team_name" in data:
        data["team_name"] = (data["team_name"] or "").strip() or None
    for k, v in data.items():
        setattr(prof, k, v)
    if "github_username" in data and prof.user_id:
        linked_user = db.query(User).filter(User.id == prof.user_id).first()
        if linked_user:
            linked_user.github_username = data["github_username"]
    hist = list(prof.history or [])
    hist.append({"event": "updated", "fields": list(data.keys()), "at": datetime.now(timezone.utc).isoformat(), "by": actor.name})
    prof.history = hist
    record_audit_log(db, actor_id=actor.id, action="hr_update_profile", entity_type="hr_profile", entity_id=prof.id)
    next_project = (prof.assigned_project or "").strip()
    if prof.user_id and prof.user_id != actor.id and next_project and next_project != prev_project:
        send_notification(
            db,
            user_id=prof.user_id,
            title="Assigned to project",
            body=f"You were added to project: {next_project}",
            category="project",
            link="/projects",
            commit=False,
        )
    db.commit()
    db.refresh(prof)
    return prof


# --- Task Management (formerly Onboarding) ---

@router.get("/onboarding")
def list_onboarding(
    profile_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    q = db.query(HrOnboardingItem)
    if profile_id is not None:
        q = q.filter(HrOnboardingItem.profile_id == profile_id)
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
            "task_id": r.task_id,
            "title": r.title,
            "task_type": r.task_type,
            "status": r.status,
            "document_submitted": r.document_submitted,
            "due_date": r.due_date,
            "notes": r.notes,
        }
        for r in q.order_by(HrOnboardingItem.created_at.desc()).all()
    ]


@router.get("/my-onboarding")
def get_my_onboarding(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        return []
    sync_onboarding_items_for_user(db, current_user, prof)
    rows = (
        db.query(HrOnboardingItem)
        .filter(HrOnboardingItem.profile_id == prof.id)
        .order_by(HrOnboardingItem.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "task_id": r.task_id,
            "title": r.title,
            "task_type": r.task_type,
            "status": r.status,
            "document_submitted": r.document_submitted,
            "due_date": r.due_date,
            "notes": r.notes,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.post("/onboarding", status_code=status.HTTP_201_CREATED)
def create_onboarding(
    payload: OnboardingCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    prof = _require_profile(db, payload.profile_id)
    data = payload.model_dump()
    clean_title = (data.get("title") or "").strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Task title is required.")
    data["title"] = clean_title

    linked_task_id: Optional[int] = None
    if prof.user_id:
        proj = resolve_project_for_profile(db, prof)
        linked_task = Task(
            title=clean_title,
            description=data.get("notes"),
            status=ONBOARDING_TO_TASK_STATUS.get(data.get("status") or "pending", "todo"),
            priority="medium",
            due_date=parse_due_date(data.get("due_date")),
            project_id=proj.id if proj else None,
            company_id=(proj.company_id if proj else None) or actor.company_id,
            creator_id=actor.id,
            assigned_user_id=prof.user_id,
        )
        db.add(linked_task)
        db.flush()
        linked_task_id = linked_task.id

    item = HrOnboardingItem(**data, task_id=linked_task_id)
    db.add(item)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_create_onboarding", entity_type="hr_onboarding", entity_id=item.id)
    if prof.user_id and prof.user_id != actor.id:
        send_notification(
            db,
            user_id=prof.user_id,
            title="New task assigned",
            body=f"{actor.name} assigned you: {clean_title}",
            category="task",
            link="/tasks",
            commit=False,
        )
    db.commit()
    db.refresh(item)
    return item


@router.patch("/onboarding/{item_id}")
def update_onboarding(
    item_id: int,
    payload: OnboardingUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    item = db.query(HrOnboardingItem).filter(HrOnboardingItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Task item not found.")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(item, k, v)

    linked_task: Optional[Task] = None
    if item.task_id:
        linked_task = db.query(Task).filter(Task.id == item.task_id).first()
    else:
        prof = db.query(HrProfile).filter(HrProfile.id == item.profile_id).first()
        if prof and prof.user_id:
            owner = db.query(User).filter(User.id == prof.user_id).first()
            if owner:
                sync_onboarding_items_for_user(db, owner, prof)
                db.refresh(item)
                if item.task_id:
                    linked_task = db.query(Task).filter(Task.id == item.task_id).first()

    if linked_task:
        if "title" in updates and updates["title"]:
            linked_task.title = str(updates["title"]).strip()
        if "notes" in updates:
            linked_task.description = updates["notes"]
        if "due_date" in updates:
            linked_task.due_date = parse_due_date(updates["due_date"])
        if "status" in updates and updates["status"]:
            linked_task.status = ONBOARDING_TO_TASK_STATUS.get(updates["status"], linked_task.status)

    record_audit_log(db, actor_id=actor.id, action="hr_update_onboarding", entity_type="hr_onboarding", entity_id=item.id)
    db.commit()
    db.refresh(item)
    return item


# --- Attendance ---

@router.get("/attendance")
def list_attendance(
    attendance_date: Optional[str] = None,
    profile_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    q = db.query(HrAttendanceRecord)
    if attendance_date:
        q = q.filter(HrAttendanceRecord.attendance_date == attendance_date)
    if profile_id is not None:
        q = q.filter(HrAttendanceRecord.profile_id == profile_id)
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
            "attendance_date": r.attendance_date,
            "status": r.status,
            "check_in": r.check_in,
            "check_out": r.check_out,
            "notes": r.notes,
        }
        for r in q.order_by(HrAttendanceRecord.attendance_date.desc(), HrAttendanceRecord.id.desc()).all()
    ]


@router.post("/attendance", status_code=status.HTTP_201_CREATED)
def record_attendance(
    payload: AttendanceCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    _require_profile(db, payload.profile_id)
    rec = HrAttendanceRecord(**payload.model_dump(), recorded_by=actor.id)
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_record_attendance", entity_type="hr_attendance", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec


# --- Leave Management ---

@router.get("/leaves")
def list_leaves(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    q = db.query(HrLeaveRequest)
    if status_filter:
        q = q.filter(HrLeaveRequest.status == status_filter)
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
            "leave_type": r.leave_type,
            "start_date": r.start_date,
            "end_date": r.end_date,
            "days": r.days,
            "reason": r.reason,
            "status": r.status,
            "reviewed_at": r.reviewed_at,
        }
        for r in q.order_by(HrLeaveRequest.created_at.desc()).all()
    ]


@router.post("/leaves", status_code=status.HTTP_201_CREATED)
def create_leave(
    payload: LeaveCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    _require_profile(db, payload.profile_id)
    rec = HrLeaveRequest(**payload.model_dump(), status="pending")
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_create_leave", entity_type="hr_leave", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/leaves/{leave_id}/review")
def review_leave(
    leave_id: int,
    payload: LeaveReview,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    if payload.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Status must be 'approved' or 'rejected'.")
    rec = db.query(HrLeaveRequest).filter(HrLeaveRequest.id == leave_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Leave request not found.")
    rec.status = payload.status
    rec.reviewed_by = actor.id
    rec.reviewed_at = datetime.now(timezone.utc)
    record_audit_log(db, actor_id=actor.id, action=f"hr_leave_{payload.status}", entity_type="hr_leave", entity_id=rec.id)
    applicant = db.query(HrProfile).filter(HrProfile.id == rec.profile_id).first()
    if applicant and applicant.user_id and applicant.user_id != actor.id:
        send_notification(
            db,
            user_id=applicant.user_id,
            title=f"Leave request {payload.status}",
            body=f"Your {rec.leave_type} ({rec.start_date} – {rec.end_date}) was {payload.status} by {actor.name}.",
            category="hr",
            link="/my-leave",
            commit=False,
        )
    db.commit()
    db.refresh(rec)
    return rec


# --- Performance & Evaluations ---

@router.get("/evaluations")
def list_evaluations(
    evaluation_type: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    q = db.query(HrEvaluation)
    if evaluation_type:
        q = q.filter(HrEvaluation.evaluation_type == evaluation_type)
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
            "evaluation_type": r.evaluation_type,
            "period": r.period,
            "rating": r.rating,
            "feedback": r.feedback,
            "status": r.status,
        }
        for r in q.order_by(HrEvaluation.created_at.desc()).all()
    ]


@router.post("/evaluations", status_code=status.HTTP_201_CREATED)
def create_evaluation(
    payload: EvaluationCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    _require_profile(db, payload.profile_id)
    if payload.rating < 1 or payload.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")
    rec = HrEvaluation(**payload.model_dump(), evaluator_id=actor.id)
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_create_evaluation", entity_type="hr_evaluation", entity_id=rec.id)
    eval_prof = db.query(HrProfile).filter(HrProfile.id == rec.profile_id).first()
    if eval_prof and eval_prof.user_id and eval_prof.user_id != actor.id:
        send_notification(
            db,
            user_id=eval_prof.user_id,
            title="New evaluation feedback",
            body=f"{actor.name} posted evaluation feedback for {rec.period} ({rec.rating}/5).",
            category="hr",
            link="/my-performance",
            commit=False,
        )
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/evaluations/{eval_id}")
def update_evaluation(
    eval_id: int,
    payload: EvaluationUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrEvaluation).filter(HrEvaluation.id == eval_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Evaluation not found.")
    data = payload.model_dump(exclude_unset=True)
    if "rating" in data and (data["rating"] < 1 or data["rating"] > 5):
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")
    for k, v in data.items():
        setattr(rec, k, v)
    record_audit_log(db, actor_id=actor.id, action="hr_update_evaluation", entity_type="hr_evaluation", entity_id=rec.id)
    if "feedback" in data or "rating" in data or "status" in data:
        eval_prof = db.query(HrProfile).filter(HrProfile.id == rec.profile_id).first()
        if eval_prof and eval_prof.user_id and eval_prof.user_id != actor.id:
            send_notification(
                db,
                user_id=eval_prof.user_id,
                title="Evaluation feedback updated",
                body=f"{actor.name} updated your evaluation for {rec.period} ({rec.rating}/5).",
                category="hr",
                link="/my-performance",
                commit=False,
            )
    db.commit()
    db.refresh(rec)
    return rec


# --- Internship Progress ---

@router.get("/internship-progress")
def list_internship_progress(
    profile_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    q = db.query(HrInternshipProgress)
    if profile_id is not None:
        q = q.filter(HrInternshipProgress.profile_id == profile_id)
    return [
        {
            "id": r.id,
            "profile_id": r.profile_id,
            "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
            "milestone_title": r.milestone_title,
            "task_completion_pct": r.task_completion_pct,
            "mentor_feedback": r.mentor_feedback,
            "status": r.status,
            "review_date": r.review_date,
        }
        for r in q.order_by(HrInternshipProgress.created_at.desc()).all()
    ]


@router.post("/internship-progress", status_code=status.HTTP_201_CREATED)
def create_internship_progress(
    payload: ProgressCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    _require_profile(db, payload.profile_id)
    pct = max(0, min(100, payload.task_completion_pct))
    rec = HrInternshipProgress(
        profile_id=payload.profile_id,
        milestone_title=payload.milestone_title,
        task_completion_pct=pct,
        mentor_feedback=payload.mentor_feedback,
        status=payload.status,
        review_date=payload.review_date,
    )
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_create_progress", entity_type="hr_progress", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/internship-progress/{prog_id}")
def update_internship_progress(
    prog_id: int,
    payload: ProgressUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrInternshipProgress).filter(HrInternshipProgress.id == prog_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Progress record not found.")
    data = payload.model_dump(exclude_unset=True)
    if "task_completion_pct" in data and data["task_completion_pct"] is not None:
        data["task_completion_pct"] = max(0, min(100, data["task_completion_pct"]))
    for k, v in data.items():
        setattr(rec, k, v)
    record_audit_log(db, actor_id=actor.id, action="hr_update_progress", entity_type="hr_progress", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec


# --- HR Reports (real DB aggregates) ---

@router.get("/reports/summary")
def hr_reports_summary(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    profiles = db.query(HrProfile).all()
    employees = [p for p in profiles if p.person_type == "employee"]
    interns = [p for p in profiles if p.person_type == "intern"]
    active_count = sum(1 for p in profiles if p.status == "active")

    dept_counts: dict[str, int] = {}
    for p in profiles:
        d = (p.department or "Unassigned").strip() or "Unassigned"
        dept_counts[d] = dept_counts.get(d, 0) + 1

    attendance = db.query(HrAttendanceRecord).all()
    present_att = sum(1 for a in attendance if a.status in ("present", "late", "checked_in"))
    attendance_rate = round((present_att / len(attendance)) * 100, 1) if attendance else 0.0

    leaves = db.query(HrLeaveRequest).all()
    leave_by_status: dict[str, int] = {}
    leave_by_type: dict[str, int] = {}
    for lv in leaves:
        leave_by_status[lv.status] = leave_by_status.get(lv.status, 0) + 1
        leave_by_type[lv.leave_type] = leave_by_type.get(lv.leave_type, 0) + 1

    candidates = db.query(HrCandidate).all()
    stage_counts: dict[str, int] = {}
    for c in candidates:
        stage_counts[c.stage] = stage_counts.get(c.stage, 0) + 1

    standups = db.query(DailyWorkLog).all()
    verified_standups = sum(1 for s in standups if s.is_commit_verified)
    total_standup_hours = round(sum(float(s.duration_hours or 0) for s in standups), 1)
    standup_consistency = round((verified_standups / len(standups)) * 100, 1) if standups else 0.0

    return {
        "headcount": {
            "total": len(profiles),
            "employees": len(employees),
            "interns": len(interns),
            "active": active_count,
            "inactive": len(profiles) - active_count,
            "by_department": [{"label": k, "count": v} for k, v in sorted(dept_counts.items())],
        },
        "attendance": {
            "total_records": len(attendance),
            "present_count": present_att,
            "attendance_rate_pct": attendance_rate,
        },
        "leaves": {
            "total": len(leaves),
            "by_status": [{"label": k, "count": v} for k, v in sorted(leave_by_status.items())],
            "by_type": [{"label": k, "count": v} for k, v in sorted(leave_by_type.items())],
        },
        "recruitment": {
            "total_candidates": len(candidates),
            "by_stage": [{"label": k, "count": v} for k, v in sorted(stage_counts.items())],
        },
        "standups": {
            "total_logs": len(standups),
            "verified_logs": verified_standups,
            "verification_rate_pct": standup_consistency,
            "total_hours": total_standup_hours,
        },
    }


@router.get("/reports/{report_type}")
def hr_reports(
    report_type: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    if report_type == "employees":
        rows = db.query(HrProfile).filter(HrProfile.person_type == "employee").all()
        return {"report": "employees", "total": len(rows), "active": sum(1 for r in rows if r.status == "active"), "items": rows}
    if report_type == "interns":
        rows = db.query(HrProfile).filter(HrProfile.person_type == "intern").all()
        return {"report": "interns", "total": len(rows), "active": sum(1 for r in rows if r.status == "active"), "items": rows}
    if report_type == "attendance":
        rows = db.query(HrAttendanceRecord).all()
        return {
            "report": "attendance",
            "total": len(rows),
            "present": sum(1 for r in rows if r.status == "present"),
            "late": sum(1 for r in rows if r.status == "late"),
            "absent": sum(1 for r in rows if r.status == "absent"),
        }
    if report_type == "leaves":
        rows = db.query(HrLeaveRequest).all()
        return {
            "report": "leaves",
            "total": len(rows),
            "pending": sum(1 for r in rows if r.status == "pending"),
            "approved": sum(1 for r in rows if r.status == "approved"),
            "rejected": sum(1 for r in rows if r.status == "rejected"),
        }
    if report_type == "recruitment":
        rows = db.query(HrCandidate).all()
        by_stage: dict[str, int] = {}
        for r in rows:
            by_stage[r.stage] = by_stage.get(r.stage, 0) + 1
        return {"report": "recruitment", "total": len(rows), "by_stage": by_stage}
    if report_type == "performance":
        rows = db.query(HrEvaluation).all()
        avg_rating = round(sum(r.rating for r in rows) / len(rows), 2) if rows else 0
        return {"report": "performance", "total": len(rows), "average_rating": avg_rating}
    raise HTTPException(status_code=404, detail=f"Unknown report type: {report_type}")


# ==============================================================================
# SELF-SERVICE ENDPOINTS (strictly scoped to current_user's own HrProfile)
# ==============================================================================

class SelfLeaveCreate(BaseModel):
    leave_type: str = "casual"  # sick | casual | exam | personal
    start_date: str
    end_date: str
    reason: Optional[str] = None


class SelfProgressCreate(BaseModel):
    milestone_title: str
    task_completion_pct: int = 0
    notes: Optional[str] = None
    status: str = "in_progress"
    review_date: Optional[str] = None


class SelfAttendanceNote(BaseModel):
    notes: Optional[str] = None


def _get_own_hr_profile(db: Session, current_user: User) -> Optional[HrProfile]:
    prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
    if prof:
        return prof
    # Link unlinked HrProfile by matching email only if user_id is still NULL
    by_email = (
        db.query(HrProfile)
        .filter(
            HrProfile.user_id.is_(None),
            func.lower(HrProfile.email) == current_user.email.strip().lower(),
        )
        .first()
    )
    if by_email:
        by_email.user_id = current_user.id
        db.commit()
        db.refresh(by_email)
        return by_email
    return None


def _serialize_own_profile(prof: Optional[HrProfile]) -> Optional[dict]:
    if not prof:
        return None
    return {
        "id": prof.id,
        "person_type": prof.person_type,
        "full_name": prof.full_name,
        "email": prof.email,
        "department": prof.department,
        "designation": prof.designation,
        "status": prof.status,
        "mentor_name": prof.mentor_name,
        "assigned_project": prof.assigned_project,
        "team_name": prof.team_name,
        "github_username": prof.github_username,
        "github_repo": prof.github_repo,
        "start_date": prof.start_date,
        "end_date": prof.end_date,
    }


def _today_ist() -> tuple[str, str]:
    now_ist = datetime.now(_IST)
    return now_ist.strftime("%Y-%m-%d"), now_ist.strftime("%H:%M")


@router.get("/my-attendance")
def get_my_attendance(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    today_str, _ = _today_ist()
    if not prof:
        return {"profile": None, "today_date": today_str, "today": None, "records": []}
    records = (
        db.query(HrAttendanceRecord)
        .filter(HrAttendanceRecord.profile_id == prof.id)
        .order_by(HrAttendanceRecord.attendance_date.desc(), HrAttendanceRecord.id.desc())
        .limit(90)
        .all()
    )
    today_rec = next((r for r in records if r.attendance_date == today_str), None)
    return {
        "profile": _serialize_own_profile(prof),
        "today_date": today_str,
        "today": today_rec,
        "records": records,
    }


@router.post("/my-attendance/check-in")
def my_attendance_check_in(
    payload: Optional[SelfAttendanceNote] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        raise HTTPException(
            status_code=404,
            detail="No HR profile linked to your account yet. Please contact HR.",
        )
    today_str, time_str = _today_ist()
    existing = (
        db.query(HrAttendanceRecord)
        .filter(HrAttendanceRecord.profile_id == prof.id, HrAttendanceRecord.attendance_date == today_str)
        .first()
    )
    if existing:
        if existing.check_in:
            return existing
        existing.check_in = time_str
        existing.status = "present"
        if payload and payload.notes:
            existing.notes = payload.notes.strip()
        db.commit()
        db.refresh(existing)
        return existing

    rec = HrAttendanceRecord(
        profile_id=prof.id,
        attendance_date=today_str,
        status="present",
        check_in=time_str,
        notes=(payload.notes.strip() if payload and payload.notes else None),
        recorded_by=current_user.id,
    )
    db.add(rec)
    record_audit_log(db, actor_id=current_user.id, action="self_check_in", entity_type="hr_attendance", entity_id=prof.id)
    db.commit()
    db.refresh(rec)
    return rec


@router.post("/my-attendance/check-out")
def my_attendance_check_out(
    payload: Optional[SelfAttendanceNote] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        raise HTTPException(
            status_code=404,
            detail="No HR profile linked to your account yet. Please contact HR.",
        )
    today_str, time_str = _today_ist()
    existing = (
        db.query(HrAttendanceRecord)
        .filter(HrAttendanceRecord.profile_id == prof.id, HrAttendanceRecord.attendance_date == today_str)
        .first()
    )
    if not existing:
        raise HTTPException(
            status_code=400,
            detail="Please clock in first before clocking out today.",
        )
    existing.check_out = time_str
    if payload and payload.notes:
        existing.notes = (f"{existing.notes}\n{payload.notes.strip()}" if existing.notes else payload.notes.strip())
    record_audit_log(db, actor_id=current_user.id, action="self_check_out", entity_type="hr_attendance", entity_id=prof.id)
    db.commit()
    db.refresh(existing)
    return existing


@router.get("/my-leave")
def get_my_leave(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        return {"profile": None, "requests": []}
    requests = (
        db.query(HrLeaveRequest)
        .filter(HrLeaveRequest.profile_id == prof.id)
        .order_by(HrLeaveRequest.created_at.desc(), HrLeaveRequest.id.desc())
        .all()
    )
    return {"profile": _serialize_own_profile(prof), "requests": requests}


@router.post("/my-leave", status_code=status.HTTP_201_CREATED)
def submit_my_leave(
    payload: SelfLeaveCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        raise HTTPException(
            status_code=404,
            detail="No HR profile linked to your account yet. Please contact HR.",
        )
    try:
        start_dt = datetime.strptime(payload.start_date.strip(), "%Y-%m-%d").date()
        end_dt = datetime.strptime(payload.end_date.strip(), "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Dates must be in YYYY-MM-DD format.")
    if end_dt < start_dt:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date.")

    allowed_types = {"sick", "casual", "exam", "personal", "paid", "unpaid"}
    leave_type = payload.leave_type.strip().lower()
    if leave_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid leave type.")

    days = max(1, (end_dt - start_dt).days + 1)
    rec = HrLeaveRequest(
        profile_id=prof.id,
        leave_type=leave_type,
        start_date=start_dt.isoformat(),
        end_date=end_dt.isoformat(),
        days=days,
        reason=(payload.reason or "").strip() or None,
        status="pending",
    )
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=current_user.id, action="self_leave_request", entity_type="hr_leave", entity_id=rec.id)
    notify_roles(
        db,
        role_slugs=["hr", "super_admin"],
        exclude_user_id=current_user.id,
        title=f"New leave request from {current_user.name}",
        body=f"{leave_type}: {rec.start_date} to {rec.end_date}",
        category="hr",
        link="/hr/leave",
        commit=False,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.get("/my-progress")
def get_my_progress(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        return {"profile": None, "milestones": []}
    milestones = (
        db.query(HrInternshipProgress)
        .filter(HrInternshipProgress.profile_id == prof.id)
        .order_by(HrInternshipProgress.created_at.desc(), HrInternshipProgress.id.desc())
        .all()
    )
    return {"profile": _serialize_own_profile(prof), "milestones": milestones}


@router.post("/my-progress", status_code=status.HTTP_201_CREATED)
def submit_my_progress(
    payload: SelfProgressCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        raise HTTPException(
            status_code=404,
            detail="No HR profile linked to your account yet. Please contact HR.",
        )
    title = payload.milestone_title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Milestone title is required.")
    pct = max(0, min(100, int(payload.task_completion_pct)))
    today_str, _ = _today_ist()
    allowed_status = {"pending", "in_progress", "completed"}
    st = payload.status.strip().lower() if payload.status else "in_progress"
    if st not in allowed_status:
        st = "completed" if pct >= 100 else "in_progress"

    rec = HrInternshipProgress(
        profile_id=prof.id,
        milestone_title=title,
        task_completion_pct=pct,
        mentor_feedback=(payload.notes or "").strip() or None,
        status=st,
        review_date=(payload.review_date or today_str).strip(),
    )
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=current_user.id, action="self_progress_submit", entity_type="hr_progress", entity_id=rec.id)
    notify_roles(
        db,
        role_slugs=["hr", "super_admin"],
        exclude_user_id=current_user.id,
        title=f"Internship progress updated by {current_user.name}",
        body=f"{title} ({pct}% complete)",
        category="hr",
        link="/hr/internship-progress",
        commit=False,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.get("/my-performance")
def get_my_performance(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = _get_own_hr_profile(db, current_user)
    if not prof:
        return {"profile": None, "evaluations": []}
    evaluations = (
        db.query(HrEvaluation)
        .filter(HrEvaluation.profile_id == prof.id)
        .order_by(HrEvaluation.created_at.desc(), HrEvaluation.id.desc())
        .all()
    )
    return {"profile": _serialize_own_profile(prof), "evaluations": evaluations}


class TeamAssignPayload(BaseModel):
    team_name: str
    profile_ids: list[int] = []


@router.post("/teams/assign")
def assign_team_members(
    payload: TeamAssignPayload,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    team_name = (payload.team_name or "").strip()
    if not team_name:
        raise HTTPException(status_code=400, detail="Team name is required.")
    target_ids = {int(pid) for pid in payload.profile_ids}
    team_key = team_name.lower()

    all_profiles = db.query(HrProfile).all()
    added_user_ids: list[int] = []
    assigned_count = 0
    removed_count = 0

    for p in all_profiles:
        prev_team = (p.team_name or "").strip()
        prev_key = prev_team.lower()
        if p.id in target_ids:
            if prev_key != team_key:
                p.team_name = team_name
                if p.user_id and p.user_id != actor.id:
                    added_user_ids.append(p.user_id)
            else:
                p.team_name = team_name
            assigned_count += 1
        elif prev_key == team_key:
            p.team_name = None
            removed_count += 1

    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_assign_team",
        entity_type="hr_team",
        details={"team_name": team_name, "assigned": assigned_count, "removed": removed_count},
    )
    for uid in set(added_user_ids):
        send_notification(
            db,
            user_id=uid,
            title=f"Added to team: {team_name}",
            body=f"{actor.name} assigned you to the {team_name} squad.",
            category="project",
            link="/my-team",
            commit=False,
        )
    db.commit()
    return {"team_name": team_name, "assigned_count": assigned_count, "removed_count": removed_count}


@router.get("/my-team")
def get_my_team(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    users = (
        db.query(User)
        .filter(User.status == "active")
        .order_by(User.name.asc())
        .all()
    )
    user_ids = [u.id for u in users]
    profs_map = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(user_ids)).all()}
        if user_ids
        else {}
    )
    my_prof = profs_map.get(current_user.id) or _get_own_hr_profile(db, current_user)

    my_team_name = ((my_prof.team_name or "").strip() or None) if my_prof else None
    my_assigned_project = ((my_prof.assigned_project or "").strip() or None) if my_prof else None
    my_mentor_name = ((my_prof.mentor_name or "").strip() or None) if my_prof else None

    # Resolve mentor user ID separately so "Message Mentor" works even when mentor is HR / Co-Founder
    my_mentor_id: Optional[int] = None
    if my_mentor_name:
        mentor_key = my_mentor_name.lower()
        for u in users:
            if (u.name or "").strip().lower() == mentor_key or (u.email or "").strip().lower() == mentor_key:
                my_mentor_id = u.id
                break

    # Strict team_name rule: NO fallback to assigned_project
    if not my_team_name:
        return {
            "my_team_name": None,
            "my_mentor_name": my_mentor_name,
            "my_mentor_id": my_mentor_id,
            "my_assigned_project": my_assigned_project,
            "message": "You have not been assigned to a team yet by HR",
            "members": [],
        }

    my_team_key = my_team_name.lower()
    members = []
    for u in users:
        role = resolve_user_role(u)
        # Strictly exclude Co-Founders (super_admin), Admins, and HR from squad list
        if role != "user":
            continue

        prof = profs_map.get(u.id)
        member_team = ((prof.team_name or "").strip() or None) if prof else None
        if not member_team or member_team.lower() != my_team_key:
            continue

        display_role = "Intern" if (prof and prof.person_type == "intern") else "Employee"
        members.append(
            {
                "id": u.id,
                "name": u.name,
                "email": u.email,
                "display_role": display_role,
                "person_type": prof.person_type if prof else None,
                "team_name": member_team,
                "department": (prof.department if prof and prof.department else u.department),
                "designation": (prof.designation if prof and prof.designation else u.designation),
                "assigned_project": (prof.assigned_project if prof else None),
                "mentor_name": prof.mentor_name if prof else None,
                "github_username": (
                    prof.github_username if prof and prof.github_username else u.github_username
                ),
            }
        )

    return {
        "my_team_name": my_team_name,
        "my_mentor_name": my_mentor_name,
        "my_mentor_id": my_mentor_id,
        "my_assigned_project": my_assigned_project,
        "members": members,
    }


@router.get("/our-teams")
def get_our_teams(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    profiles = (
        db.query(HrProfile)
        .filter(HrProfile.status == "active")
        .order_by(HrProfile.full_name.asc())
        .all()
    )
    user_ids = [p.user_id for p in profiles if p.user_id]
    users_map = (
        {u.id: u for u in db.query(User).filter(User.id.in_(user_ids)).all()}
        if user_ids
        else {}
    )

    grouped: dict[str, dict] = {}
    interns_count = 0
    employees_count = 0

    for p in profiles:
        u = users_map.get(p.user_id) if p.user_id else None
        is_intern = p.person_type == "intern"
        if is_intern:
            interns_count += 1
        else:
            employees_count += 1

        raw_team = (p.team_name or "").strip()
        label = raw_team if raw_team else "Unassigned Squad"
        key = label.lower()

        if key not in grouped:
            grouped[key] = {
                "team_name": label,
                "is_unassigned": not bool(raw_team),
                "projects_set": set(),
                "mentors_set": set(),
                "members": [],
            }

        if p.assigned_project and p.assigned_project.strip():
            grouped[key]["projects_set"].add(p.assigned_project.strip())
        if p.mentor_name and p.mentor_name.strip():
            grouped[key]["mentors_set"].add(p.mentor_name.strip())

        grouped[key]["members"].append(
            {
                "id": p.id,
                "user_id": p.user_id,
                "name": p.full_name,
                "email": p.email,
                "display_role": "Intern" if is_intern else "Employee",
                "person_type": p.person_type,
                "designation": p.designation,
                "assigned_project": p.assigned_project,
                "mentor_name": p.mentor_name,
                "github_username": p.github_username or (u.github_username if u else None),
            }
        )

    teams_out = []
    named_team_count = 0
    for g in grouped.values():
        if not g["is_unassigned"]:
            named_team_count += 1
        teams_out.append(
            {
                "team_name": g["team_name"],
                "is_unassigned": g["is_unassigned"],
                "member_count": len(g["members"]),
                "assigned_projects": sorted(g["projects_set"]),
                "mentors": sorted(g["mentors_set"]),
                "members": g["members"],
            }
        )

    teams_out.sort(key=lambda t: (1 if t["is_unassigned"] else 0, t["team_name"].lower()))

    return {
        "summary": {
            "total_teams": named_team_count,
            "total_members": len(profiles),
            "interns": interns_count,
            "employees": employees_count,
        },
        "teams": teams_out,
    }


# --- Convert Candidate to Intern / Employee ---

class ConvertCandidatePayload(BaseModel):
    person_type: str = "intern"  # intern | employee
    department: Optional[str] = None
    designation: Optional[str] = None
    mentor_name: Optional[str] = None
    assigned_project: Optional[str] = None
    team_name: Optional[str] = None
    github_username: Optional[str] = None
    github_repo: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    create_user_account: bool = True
    password: Optional[str] = None


@router.post("/candidates/{candidate_id}/convert", status_code=status.HTTP_201_CREATED)
def convert_candidate_to_profile(
    candidate_id: int,
    payload: ConvertCandidatePayload,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    cand = db.query(HrCandidate).filter(HrCandidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found.")
    if payload.person_type not in ("intern", "employee"):
        raise HTTPException(status_code=400, detail="person_type must be 'intern' or 'employee'.")
    email = cand.email.lower().strip()
    if db.query(HrProfile).filter(func.lower(HrProfile.email) == email).first():
        raise HTTPException(status_code=409, detail="An HR profile with this candidate's email already exists.")

    try:
        existing_user = db.query(User).filter(func.lower(User.email) == email).first()
        linked_user_id: Optional[int] = existing_user.id if existing_user else None

        if payload.create_user_account and not existing_user:
            if not payload.password or len(payload.password.strip()) < 8:
                raise HTTPException(
                    status_code=400,
                    detail="Password (at least 8 characters) is required to create a login account.",
                )
            new_user = User(
                email=email,
                name=cand.name,
                hashed_password=security.get_password_hash(payload.password.strip()),
                role="user",
                is_admin=False,
                status="active",
                phone=cand.phone,
                github_username=(payload.github_username or "").strip().lstrip("@") or None,
                modules=[],
            )
            db.add(new_user)
            db.flush()
            linked_user_id = new_user.id

        prof = HrProfile(
            user_id=linked_user_id,
            person_type=payload.person_type,
            full_name=cand.name,
            email=email,
            phone=cand.phone,
            department=payload.department,
            designation=payload.designation or cand.position,
            status="active",
            mentor_name=payload.mentor_name,
            assigned_project=payload.assigned_project,
            team_name=(payload.team_name or "").strip() or None,
            github_username=(payload.github_username or "").strip().lstrip("@") or None,
            github_repo=(payload.github_repo or "").strip() or None,
            start_date=payload.start_date,
            end_date=payload.end_date,
            notes=f"Converted from candidate #{cand.id}",
            history=[
                {
                    "event": "converted_from_candidate",
                    "candidate_id": cand.id,
                    "at": datetime.now(timezone.utc).isoformat(),
                    "by": actor.name,
                }
            ],
            created_by=actor.id,
        )
        db.add(prof)
        cand.stage = "hired"
        db.flush()

        # Seed default onboarding checklist items for smooth Day-1 ramp-up
        default_items = [
            ("Account setup & 2FA enabled", "task"),
            ("GitHub repository access granted", "task"),
            ("Nextcloud CRM_Files folder access", "document"),
            ("Mentor assignment & kickoff sync", "task"),
        ]
        for title, ttype in default_items:
            db.add(
                HrOnboardingItem(
                    profile_id=prof.id,
                    title=title,
                    task_type=ttype,
                    status="pending",
                    document_submitted=False,
                )
            )

        record_audit_log(
            db,
            actor_id=actor.id,
            action="hr_convert_candidate",
            entity_type="hr_profile",
            entity_id=prof.id,
            details={"candidate_id": cand.id, "person_type": payload.person_type},
        )
        if linked_user_id and linked_user_id != actor.id and payload.assigned_project:
            send_notification(
                db,
                user_id=linked_user_id,
                title="Assigned to project",
                body=f"You were added to project: {payload.assigned_project.strip()}",
                category="project",
                link="/projects",
                commit=False,
            )
        db.commit()
        db.refresh(prof)
        return prof
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


# --- Attendance CSV Export ---

@router.get("/attendance/export-csv")
def export_attendance_csv(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    names = _profile_map(db)
    records = db.query(HrAttendanceRecord).order_by(HrAttendanceRecord.attendance_date.desc()).all()
    csv_text = build_csv_string(
        ["id", "profile_name", "attendance_date", "status", "check_in", "check_out", "notes"],
        [
            {
                "id": r.id,
                "profile_name": names.get(r.profile_id, f"#{r.profile_id}"),
                "attendance_date": r.attendance_date,
                "status": r.status,
                "check_in": r.check_in or "",
                "check_out": r.check_out or "",
                "notes": r.notes or "",
            }
            for r in records
        ],
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=codevstudio-attendance.csv"},
    )


# --- Company Holiday Calendar ---

class HolidayCreate(BaseModel):
    name: str
    holiday_date: str
    holiday_type: str = "company"
    description: Optional[str] = None


@router.get("/holidays")
def list_holidays(
    db: Session = Depends(get_db),
    _: User = Depends(deps.get_current_active_user),
):
    return db.query(HrHoliday).order_by(HrHoliday.holiday_date.asc(), HrHoliday.id.asc()).all()


@router.post("/holidays", status_code=status.HTTP_201_CREATED)
def create_holiday(
    payload: HolidayCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Holiday name is required.")
    try:
        datetime.strptime(payload.holiday_date.strip(), "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="holiday_date must be YYYY-MM-DD.")
    htype = payload.holiday_type.strip().lower()
    if htype not in ("national", "company", "optional"):
        htype = "company"
    rec = HrHoliday(
        name=name,
        holiday_date=payload.holiday_date.strip(),
        holiday_type=htype,
        description=(payload.description or "").strip() or None,
        created_by=actor.id,
    )
    db.add(rec)
    db.flush()
    record_audit_log(db, actor_id=actor.id, action="hr_create_holiday", entity_type="hr_holiday", entity_id=rec.id)
    db.commit()
    db.refresh(rec)
    return rec


@router.delete("/holidays/{holiday_id}")
def delete_holiday(
    holiday_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrHoliday).filter(HrHoliday.id == holiday_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Holiday not found.")
    record_audit_log(db, actor_id=actor.id, action="hr_delete_holiday", entity_type="hr_holiday", entity_id=rec.id)
    db.delete(rec)
    db.commit()
    return {"deleted": True, "id": holiday_id}


# --- Learning & Development Resources ---

class LearningResourceCreate(BaseModel):
    title: str
    category: str = "onboarding"
    url: Optional[str] = None
    description: Optional[str] = None
    audience: str = "all"
    is_published: bool = True


class LearningResourceUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    url: Optional[str] = None
    description: Optional[str] = None
    audience: Optional[str] = None
    is_published: Optional[bool] = None


@router.get("/learning-resources")
def list_learning_resources(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    q = db.query(HrLearningResource)
    if resolve_user_role(current_user) == "user":
        q = q.filter(HrLearningResource.is_published.is_(True))
        prof = _get_own_hr_profile(db, current_user)
        if prof and prof.person_type == "intern":
            q = q.filter(HrLearningResource.audience.in_(["all", "intern"]))
        elif prof and prof.person_type == "employee":
            q = q.filter(HrLearningResource.audience.in_(["all", "employee"]))
    return q.order_by(HrLearningResource.created_at.desc(), HrLearningResource.id.desc()).all()


@router.post("/learning-resources", status_code=status.HTTP_201_CREATED)
def create_learning_resource(
    payload: LearningResourceCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Resource title is required.")
    url_clean = (payload.url or "").strip() or None
    if url_clean and not url_clean.startswith(("https://", "http://")):
        raise HTTPException(status_code=400, detail="Resource URL must start with http:// or https://.")
    rec = HrLearningResource(
        title=title,
        category=(payload.category or "onboarding").strip().lower(),
        url=url_clean,
        description=(payload.description or "").strip() or None,
        audience=(payload.audience or "all").strip().lower(),
        is_published=bool(payload.is_published),
        created_by=actor.id,
    )
    db.add(rec)
    db.flush()
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_create_learning_resource",
        entity_type="hr_learning_resource",
        entity_id=rec.id,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/learning-resources/{resource_id}")
def update_learning_resource(
    resource_id: int,
    payload: LearningResourceUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrLearningResource).filter(HrLearningResource.id == resource_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Learning resource not found.")
    data = payload.model_dump(exclude_unset=True)
    if "url" in data and data["url"]:
        u = data["url"].strip()
        if not u.startswith(("https://", "http://")):
            raise HTTPException(status_code=400, detail="Resource URL must start with http:// or https://.")
        data["url"] = u
    for k, v in data.items():
        setattr(rec, k, v)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_update_learning_resource",
        entity_type="hr_learning_resource",
        entity_id=rec.id,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.delete("/learning-resources/{resource_id}")
def delete_learning_resource(
    resource_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrLearningResource).filter(HrLearningResource.id == resource_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Learning resource not found.")
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_delete_learning_resource",
        entity_type="hr_learning_resource",
        entity_id=rec.id,
    )
    db.delete(rec)
    db.commit()
    return {"deleted": True, "id": resource_id}


# --- Exit & Offboarding ---

_DEFAULT_OFFBOARDING_CHECKLIST = [
    {"key": "handover", "label": "Project handover & code pushed to GitHub", "done": False},
    {"key": "access", "label": "Revoke GitHub, Nextcloud & CRM credentials", "done": False},
    {"key": "eval", "label": "Complete final mentor evaluation sign-off", "done": False},
    {"key": "cert", "label": "Generate & share Internship Completion Certificate", "done": False},
]


class OffboardingCreate(BaseModel):
    profile_id: int
    exit_date: Optional[str] = None
    reason: Optional[str] = None
    notes: Optional[str] = None


class OffboardingUpdate(BaseModel):
    exit_date: Optional[str] = None
    reason: Optional[str] = None
    checklist_json: Optional[list[dict]] = None
    access_revoked: Optional[bool] = None
    final_evaluation_signed: Optional[bool] = None
    status: Optional[str] = None
    notes: Optional[str] = None


@router.get("/offboarding")
def list_offboarding(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr_or_super_admin),
):
    profs = {p.id: p for p in db.query(HrProfile).all()}
    rows = db.query(HrOffboardingRecord).order_by(HrOffboardingRecord.created_at.desc()).all()
    out = []
    for r in rows:
        p = profs.get(r.profile_id)
        out.append(
            {
                "id": r.id,
                "profile_id": r.profile_id,
                "profile_name": p.full_name if p else f"#{r.profile_id}",
                "person_type": p.person_type if p else "intern",
                "department": p.department if p else None,
                "designation": p.designation if p else None,
                "assigned_project": p.assigned_project if p else None,
                "start_date": p.start_date if p else None,
                "end_date": p.end_date if p else None,
                "exit_date": r.exit_date,
                "reason": r.reason,
                "checklist_json": r.checklist_json or [],
                "access_revoked": bool(r.access_revoked),
                "final_evaluation_signed": bool(r.final_evaluation_signed),
                "certificate_issued": bool(r.certificate_issued),
                "certificate_issued_at": r.certificate_issued_at,
                "status": r.status,
                "notes": r.notes,
            }
        )
    return out


@router.post("/offboarding", status_code=status.HTTP_201_CREATED)
def create_offboarding(
    payload: OffboardingCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    _require_profile(db, payload.profile_id)
    rec = HrOffboardingRecord(
        profile_id=payload.profile_id,
        exit_date=(payload.exit_date or "").strip() or None,
        reason=(payload.reason or "").strip() or None,
        notes=(payload.notes or "").strip() or None,
        checklist_json=[dict(item) for item in _DEFAULT_OFFBOARDING_CHECKLIST],
        status="initiated",
        created_by=actor.id,
    )
    db.add(rec)
    db.flush()
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_create_offboarding",
        entity_type="hr_offboarding",
        entity_id=rec.id,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.patch("/offboarding/{record_id}")
def update_offboarding(
    record_id: int,
    payload: OffboardingUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrOffboardingRecord).filter(HrOffboardingRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Offboarding record not found.")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(rec, k, v)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_update_offboarding",
        entity_type="hr_offboarding",
        entity_id=rec.id,
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.post("/offboarding/{record_id}/issue-certificate")
def issue_completion_certificate(
    record_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_hr_or_super_admin),
):
    rec = db.query(HrOffboardingRecord).filter(HrOffboardingRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Offboarding record not found.")
    prof = _require_profile(db, rec.profile_id)
    rec.certificate_issued = True
    rec.certificate_issued_at = datetime.now(timezone.utc)
    if rec.access_revoked and rec.final_evaluation_signed:
        rec.status = "completed"
    record_audit_log(
        db,
        actor_id=actor.id,
        action="hr_issue_certificate",
        entity_type="hr_offboarding",
        entity_id=rec.id,
    )
    if prof.user_id and prof.user_id != actor.id:
        send_notification(
            db,
            user_id=prof.user_id,
            title="Completion certificate issued",
            body=f"Your Internship / Experience Certificate has been issued by {actor.name}.",
            category="hr",
            link="/my-performance",
            commit=False,
        )
    db.commit()
    db.refresh(rec)
    return {
        "id": rec.id,
        "certificate_issued": rec.certificate_issued,
        "certificate_issued_at": rec.certificate_issued_at,
        "profile_name": prof.full_name,
        "person_type": prof.person_type,
        "designation": prof.designation,
        "department": prof.department,
        "assigned_project": prof.assigned_project,
        "start_date": prof.start_date,
        "end_date": prof.end_date or rec.exit_date,
    }

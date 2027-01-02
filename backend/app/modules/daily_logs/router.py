from datetime import datetime, timedelta, timezone
import re
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, HrProfile, DailyWorkLog, Project, Task, Activity, TimeEntry
from app.api import deps
from app.common.notifications import notify_roles
from app.core.config import settings
from app.modules.hr.onboarding_sync import sync_onboarding_items_for_user
from app.shared.rbac import resolve_user_role

router = APIRouter()

_REPO_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_IST = timezone(timedelta(hours=5, minutes=30))


class GitHubHandlePayload(BaseModel):
    github_username: str


class DailyWorkLogCreate(BaseModel):
    log_date: Optional[str] = None
    summary_today: str
    blockers: str
    plan_tomorrow: str
    github_repo: Optional[str] = None
    github_commits: Optional[list[dict]] = None
    github_username: Optional[str] = None
    task_id: int = Field(..., gt=0, description="Task worked on is required")
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration_hours: float = Field(..., gt=0, description="Work duration must be greater than 0")

    @field_validator("summary_today", "blockers", "plan_tomorrow")
    @classmethod
    def validate_non_empty_text(cls, v: str, info) -> str:
        cleaned = (v or "").strip()
        if not cleaned:
            raise ValueError(f"{info.field_name} cannot be blank.")
        return cleaned


def _github_headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "codeVstudio-CRM-DailyLogs/1.0",
    }
    token = (settings.GITHUB_TOKEN or "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _resolve_github_username(db: Session, user: User) -> Optional[str]:
    if user.github_username and user.github_username.strip():
        return user.github_username.strip()
    prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    if prof and prof.github_username and prof.github_username.strip():
        return prof.github_username.strip()
    return None


def _resolve_assigned_project_and_repo(
    db: Session, user: User
) -> tuple[Optional[Project], Optional[HrProfile], Optional[str]]:
    prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    assigned_proj: Optional[Project] = None

    # 1. Match HrProfile.assigned_project against Project.name (case-insensitive)
    if prof and prof.assigned_project and prof.assigned_project.strip():
        assigned_proj = (
            db.query(Project)
            .filter(func.lower(Project.name) == prof.assigned_project.strip().lower())
            .first()
        )

    # 2. Otherwise check projects referenced by tasks assigned to the user
    if not assigned_proj:
        task_with_proj = (
            db.query(Task)
            .filter(Task.assigned_user_id == user.id, Task.project_id.isnot(None))
            .order_by(Task.created_at.desc())
            .first()
        )
        if task_with_proj and task_with_proj.project_id:
            assigned_proj = db.query(Project).filter(Project.id == task_with_proj.project_id).first()

    # 3. Otherwise check projects created by the user
    if not assigned_proj:
        assigned_proj = (
            db.query(Project)
            .filter(Project.user_id == user.id)
            .order_by(Project.created_at.desc())
            .first()
        )

    repo: Optional[str] = None
    if assigned_proj and assigned_proj.github_repo and assigned_proj.github_repo.strip():
        repo = assigned_proj.github_repo.strip()
    elif prof and prof.github_repo and prof.github_repo.strip():
        repo = prof.github_repo.strip()

    return assigned_proj, prof, repo


def _ist_date_to_utc_range(target_date: str) -> tuple[str, str]:
    try:
        day = datetime.strptime(target_date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD.")
    start_ist = datetime(day.year, day.month, day.day, 0, 0, 0, tzinfo=_IST)
    end_ist = datetime(day.year, day.month, day.day, 23, 59, 59, tzinfo=_IST)
    since_utc = start_ist.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    until_utc = end_ist.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return since_utc, until_utc


def _fetch_repo_commits_for_date(repo: str, github_username: str, target_date: str) -> list[dict]:
    since_utc, until_utc = _ist_date_to_utc_range(target_date)
    url = f"https://api.github.com/repos/{repo}/commits"
    params = {
        "author": github_username,
        "since": since_utc,
        "until": until_utc,
        "per_page": 50,
    }

    with httpx.Client(timeout=12.0) as client:
        resp = client.get(url, headers=_github_headers(), params=params)
        if resp.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail=f"Repository '{repo}' not found or not accessible with the configured GITHUB_TOKEN.",
            )
        if resp.status_code == 409:
            return []
        resp.raise_for_status()
        items = resp.json()

    if not isinstance(items, list):
        return []

    commits: list[dict] = []
    for c in items:
        sha = str(c.get("sha") or "")
        commit_obj = c.get("commit") or {}
        message = str(commit_obj.get("message") or "").splitlines()[0] if commit_obj.get("message") else ""
        author_obj = commit_obj.get("author") or {}
        commits.append(
            {
                "repo": repo,
                "sha": sha[:7],
                "message": message,
                "url": str(c.get("html_url") or f"https://github.com/{repo}/commit/{sha}"),
                "timestamp": str(author_obj.get("date") or ""),
            }
        )
    return commits


@router.get("/my-context")
def get_my_standup_context(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    proj, prof, repo = _resolve_assigned_project_and_repo(db, current_user)
    gh_username = _resolve_github_username(db, current_user)
    if prof:
        sync_onboarding_items_for_user(db, current_user, prof)

    tasks_q = (
        db.query(Task)
        .filter((Task.assigned_user_id == current_user.id) | (Task.creator_id == current_user.id))
        .order_by(Task.created_at.desc())
        .all()
    )
    active_tasks = [t for t in tasks_q if t.status != "done"] or tasks_q
    proj_ids = {t.project_id for t in active_tasks if t.project_id}
    proj_names = (
        {p.id: p.name for p in db.query(Project.id, Project.name).filter(Project.id.in_(proj_ids)).all()}
        if proj_ids
        else {}
    )
    parent_ids = {t.parent_task_id for t in active_tasks if t.parent_task_id}
    parent_titles = (
        {p.id: p.title for p in db.query(Task.id, Task.title).filter(Task.id.in_(parent_ids)).all()}
        if parent_ids
        else {}
    )

    # Group each parent task directly before its own subtasks for clear selection
    subtasks_by_parent: dict[int, list[Task]] = {}
    top_level: list[Task] = []
    present_ids = {t.id for t in active_tasks}
    orphan_subtasks: list[Task] = []
    for t in active_tasks:
        if t.parent_task_id is None:
            top_level.append(t)
        elif t.parent_task_id in present_ids:
            subtasks_by_parent.setdefault(t.parent_task_id, []).append(t)
        else:
            orphan_subtasks.append(t)

    ordered_tasks: list[Task] = []
    for parent in top_level:
        ordered_tasks.append(parent)
        ordered_tasks.extend(
            sorted(
                subtasks_by_parent.get(parent.id, []),
                key=lambda item: item.created_at or datetime.min.replace(tzinfo=timezone.utc),
            )
        )
    ordered_tasks.extend(orphan_subtasks)

    return {
        "today_date_ist": datetime.now(_IST).strftime("%Y-%m-%d"),
        "github_username": gh_username,
        "github_repo": repo,
        "assigned_project": proj.name if proj else (prof.assigned_project if prof else None),
        "assigned_project_id": proj.id if proj else None,
        "tasks": [
            {
                "id": t.id,
                "title": (
                    f"{parent_titles[t.parent_task_id]} → {t.title}"
                    if t.parent_task_id and t.parent_task_id in parent_titles
                    else t.title
                ),
                "raw_title": t.title,
                "is_subtask": bool(t.parent_task_id),
                "parent_task_id": t.parent_task_id,
                "parent_title": parent_titles.get(t.parent_task_id) if t.parent_task_id else None,
                "status": t.status,
                "priority": t.priority,
                "project_id": t.project_id,
                "project_name": proj_names.get(t.project_id) if t.project_id else None,
            }
            for t in ordered_tasks
        ],
    }


@router.get("/github-repos")
def list_github_repos(
    _: User = Depends(deps.get_current_active_user),
):
    org = (settings.GITHUB_ORG or "codeVstudio").strip()
    if not org:
        return []

    headers = _github_headers()
    results: list[dict] = []
    seen: set[str] = set()

    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.get(
                f"https://api.github.com/orgs/{org}/repos",
                headers=headers,
                params={"type": "public", "per_page": 100, "sort": "updated"},
            )
            resp.raise_for_status()
            org_repos = resp.json()
            if isinstance(org_repos, list):
                for r in org_repos:
                    if not isinstance(r, dict) or r.get("private", False):
                        continue
                    cleaned = str(r.get("full_name") or "").strip()
                    if not cleaned:
                        continue
                    key = cleaned.lower()
                    if key in seen:
                        continue
                    seen.add(key)
                    results.append({"full_name": cleaned, "private": False})
    except Exception:
        return []

    return results


@router.get("/github-check")
def check_github_commits(
    repo: Optional[str] = Query(default=None, description="Target repository in owner/repo format"),
    date: Optional[str] = Query(default=None, description="Date in YYYY-MM-DD format (IST)"),
    github_username: Optional[str] = Query(default=None, description="Optional GitHub username override"),
    username: Optional[str] = Query(default=None, description="Alias for github_username"),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    _, _, assigned_repo = _resolve_assigned_project_and_repo(db, current_user)
    role = resolve_user_role(current_user)
    repo_clean = (assigned_repo if role == "user" else (repo or assigned_repo or "")).strip()

    if not repo_clean or not _REPO_PATTERN.match(repo_clean):
        raise HTTPException(
            status_code=400,
            detail="No valid GitHub repository assigned (expected owner/repo). Ask HR or a Co-Founder to assign your repository.",
        )

    # Anti-spoofing: for user accounts, always enforce server IST date & DB-linked GitHub username
    today_ist = datetime.now(_IST).strftime("%Y-%m-%d")
    if role == "user":
        target_date = today_ist
        gh_user = _resolve_github_username(db, current_user)
        if not gh_user:
            raise HTTPException(
                status_code=400,
                detail="No GitHub username assigned to your account. Ask HR or a Co-Founder to link your GitHub username.",
            )
    else:
        target_date = (date or today_ist).strip()
        override = (github_username or username or "").strip().lstrip("@")
        gh_user = override or _resolve_github_username(db, current_user)
        if not gh_user:
            raise HTTPException(
                status_code=400,
                detail="No GitHub username linked. Enter your GitHub username to verify commits.",
            )

    try:
        commits = _fetch_repo_commits_for_date(repo_clean, gh_user, target_date)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not fetch GitHub commits: {str(exc)}",
        )

    return {
        "verified": len(commits) > 0,
        "count": len(commits),
        "repo": repo_clean,
        "github_username": gh_user,
        "date": target_date,
        "commits": commits,
    }


@router.put("/github-username")
def update_my_github_username(
    payload: GitHubHandlePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    handle = payload.github_username.strip().lstrip("@")
    current_user.github_username = handle or None
    prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
    if prof:
        prof.github_username = handle or None
    db.commit()
    return {"github_username": current_user.github_username}


@router.post("", status_code=201)
def create_daily_log(
    payload: DailyWorkLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    role = resolve_user_role(current_user)
    today_ist = datetime.now(_IST).strftime("%Y-%m-%d")
    log_date = today_ist if role == "user" else (payload.log_date or today_ist).strip()
    summary = payload.summary_today.strip()
    blockers_val = payload.blockers.strip()
    plan_val = payload.plan_tomorrow.strip()
    if not summary:
        raise HTTPException(status_code=400, detail="Daily summary is required.")
    if not blockers_val:
        raise HTTPException(status_code=400, detail="Blockers field is required (enter 'None' if there are no blockers).")
    if not plan_val:
        raise HTTPException(status_code=400, detail="Plan for tomorrow is required.")

    # Only HR / Co-Founders may update github_username via this payload; user accounts are strictly locked to DB value
    if role != "user" and payload.github_username and payload.github_username.strip():
        handle = payload.github_username.strip().lstrip("@")
        current_user.github_username = handle
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof:
            prof.github_username = handle

    assigned_proj, _, assigned_repo = _resolve_assigned_project_and_repo(db, current_user)
    repo_val = (
        assigned_repo
        if role == "user"
        else ((payload.github_repo or assigned_repo or "").strip() or None)
    )

    task_obj = db.query(Task).filter(Task.id == payload.task_id).first()
    if not task_obj:
        raise HTTPException(status_code=400, detail="Selected task was not found.")
    if role == "user":
        if task_obj.assigned_user_id != current_user.id and task_obj.creator_id != current_user.id:
            raise HTTPException(status_code=403, detail="You can only log work against your own tasks.")

    commits = payload.github_commits if isinstance(payload.github_commits, list) else []
    count = len(commits)
    start_time = (payload.start_time or "").strip() or None
    end_time = (payload.end_time or "").strip() or None
    duration = float(payload.duration_hours)
    if duration <= 0:
        raise HTTPException(status_code=400, detail="End time must be strictly after start time (duration_hours > 0).")

    entry = DailyWorkLog(
        user_id=current_user.id,
        log_date=log_date,
        summary_today=summary,
        blockers=blockers_val,
        plan_tomorrow=plan_val,
        github_repo=repo_val,
        github_commits_count=count,
        github_commits_json=commits,
        is_commit_verified=count > 0,
        task_id=task_obj.id,
        start_time=start_time,
        end_time=end_time,
        duration_hours=duration,
    )
    db.add(entry)
    db.flush()

    # Auto-sync corresponding record into activities table (Activity Log)
    linked_project_id = (task_obj.project_id if task_obj and task_obj.project_id else None) or (
        assigned_proj.id if assigned_proj else None
    )
    linked_company_id = (
        (task_obj.company_id if task_obj and task_obj.company_id else None)
        or (assigned_proj.company_id if assigned_proj else None)
        or current_user.company_id
    )
    entity_type = "project" if linked_project_id else ("task" if task_obj else "standup")
    entity_id = linked_project_id or (task_obj.id if task_obj else entry.id)

    time_part = ""
    if start_time and end_time:
        dur_label = f" ({duration:.1f} hrs)" if duration is not None else ""
        time_part = f" · {start_time} – {end_time}{dur_label}"

    subject = (
        f"Daily Standup: {task_obj.title}{time_part}"
        if task_obj
        else f"Daily Standup ({log_date}){time_part}"
    )
    sha_list = ", ".join(str(c.get("sha") or "") for c in commits[:10] if c.get("sha"))
    body_lines = [summary]
    if repo_val:
        commit_info = f"Verified {count} commit(s) in {repo_val}" if count > 0 else f"Repo: {repo_val} (0 commits verified)"
        if sha_list:
            commit_info += f" [{sha_list}]"
        body_lines.append(commit_info)
    if start_time and end_time:
        dur_str = f" ({duration:.1f} hrs)" if duration is not None else ""
        body_lines.append(f"Time: {start_time} – {end_time}{dur_str}")
    if entry.blockers:
        body_lines.append(f"Blockers: {entry.blockers}")
    if entry.plan_tomorrow:
        body_lines.append(f"Plan Tomorrow: {entry.plan_tomorrow}")

    activity = Activity(
        entity_type=entity_type,
        entity_id=entity_id,
        company_id=linked_company_id,
        activity_type="note",
        subject=subject,
        body="\n".join(body_lines),
        mentions=[],
        attachments=[],
        actor_id=current_user.id,
    )
    db.add(activity)

    # Also auto-sync a structured TimeEntry when linked to a project with valid hours
    if linked_project_id and duration and duration > 0:
        try:
            log_dt = datetime.strptime(log_date, "%Y-%m-%d").replace(tzinfo=_IST)
        except ValueError:
            log_dt = datetime.now(_IST)
        te_notes = f"[Daily Standup] {summary}"
        if start_time and end_time:
            te_notes = f"[Daily Standup {start_time} – {end_time}] {summary}"
        if sha_list:
            te_notes += f" [{sha_list}]"
        db.add(
            TimeEntry(
                project_id=linked_project_id,
                task_id=task_obj.id if task_obj else None,
                user_id=current_user.id,
                hours=duration,
                billable=True,
                notes=te_notes,
                logged_date=log_dt.astimezone(timezone.utc),
            )
        )

    commit_word = "commit" if count == 1 else "commits"
    notify_roles(
        db,
        role_slugs=["hr", "super_admin"],
        exclude_user_id=current_user.id,
        title=f"Daily Standup submitted by {current_user.name}",
        body=f"{duration:g}h logged · {count} verified {commit_word} on {repo_val or 'assigned repo'}",
        category="standup",
        link="/daily-standup",
        commit=False,
    )

    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "user_id": entry.user_id,
        "user_name": current_user.name,
        "user_email": current_user.email,
        "github_username": _resolve_github_username(db, current_user),
        "github_repo": entry.github_repo,
        "task_id": entry.task_id,
        "task_title": task_obj.title if task_obj else None,
        "start_time": entry.start_time,
        "end_time": entry.end_time,
        "duration_hours": entry.duration_hours,
        "log_date": entry.log_date,
        "summary_today": entry.summary_today,
        "blockers": entry.blockers,
        "plan_tomorrow": entry.plan_tomorrow,
        "github_commits_count": entry.github_commits_count,
        "github_commits_json": entry.github_commits_json or [],
        "is_commit_verified": entry.is_commit_verified,
        "created_at": entry.created_at,
        "activity_id": activity.id,
    }


@router.get("")
def list_daily_logs(
    date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    role = resolve_user_role(current_user)
    q = db.query(DailyWorkLog)
    if role == "user":
        q = q.filter(DailyWorkLog.user_id == current_user.id)
    if date:
        q = q.filter(DailyWorkLog.log_date == date.strip())
    rows = q.order_by(DailyWorkLog.log_date.desc(), DailyWorkLog.created_at.desc()).limit(100).all()

    user_ids = {r.user_id for r in rows}
    task_ids = {r.task_id for r in rows if r.task_id}
    users_map = {u.id: u for u in db.query(User).filter(User.id.in_(user_ids)).all()} if user_ids else {}
    profs_map = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(user_ids)).all()}
        if user_ids
        else {}
    )
    tasks_rows = db.query(Task.id, Task.title, Task.project_id).filter(Task.id.in_(task_ids)).all() if task_ids else []
    tasks_map = {t.id: t.title for t in tasks_rows}
    task_proj_map = {t.id: t.project_id for t in tasks_rows if t.project_id}
    proj_ids = set(task_proj_map.values())
    projs_map = (
        {pr.id: pr.name for pr in db.query(Project.id, Project.name).filter(Project.id.in_(proj_ids)).all()}
        if proj_ids
        else {}
    )

    out = []
    for r in rows:
        u = users_map.get(r.user_id)
        p = profs_map.get(r.user_id)
        if u and u.role == "super_admin":
            display_role = "Co-Founder"
        elif u and u.role == "hr":
            display_role = "HR"
        elif p and p.person_type == "intern":
            display_role = "Intern"
        elif p and p.designation:
            display_role = p.designation
        else:
            display_role = "Employee"

        pid = task_proj_map.get(r.task_id) if r.task_id else None
        proj_name = (projs_map.get(pid) if pid else None) or (p.assigned_project if p else None)

        out.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "user_name": u.name if u else "Member",
                "user_email": u.email if u else "",
                "display_role": display_role,
                "github_username": (u.github_username if u else None) or (p.github_username if p else None),
                "github_repo": r.github_repo,
                "project_id": pid,
                "project_name": proj_name,
                "task_id": r.task_id,
                "task_title": tasks_map.get(r.task_id) if r.task_id else None,
                "start_time": r.start_time,
                "end_time": r.end_time,
                "duration_hours": r.duration_hours,
                "log_date": r.log_date,
                "summary_today": r.summary_today,
                "blockers": r.blockers,
                "plan_tomorrow": r.plan_tomorrow,
                "github_commits_count": r.github_commits_count,
                "github_commits_json": r.github_commits_json or [],
                "is_commit_verified": r.is_commit_verified,
                "created_at": r.created_at,
            }
        )
    return out

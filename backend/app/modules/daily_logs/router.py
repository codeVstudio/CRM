from datetime import datetime, timezone
import os
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, HrProfile, DailyWorkLog
from app.api import deps
from app.shared.rbac import resolve_user_role

router = APIRouter()


class GitHubHandlePayload(BaseModel):
    github_username: str


class DailyWorkLogCreate(BaseModel):
    log_date: Optional[str] = None
    summary_today: str
    blockers: Optional[str] = None
    plan_tomorrow: Optional[str] = None
    github_commits: Optional[list[dict]] = None
    github_username: Optional[str] = None


def _resolve_github_username(db: Session, user: User) -> Optional[str]:
    if user.github_username and user.github_username.strip():
        return user.github_username.strip()
    prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    if prof and prof.github_username and prof.github_username.strip():
        return prof.github_username.strip()
    return None


def _fetch_github_commits_for_date(github_username: str, target_date: str) -> list[dict]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "codeVstudio-CRM-DailyLogs/1.0",
    }
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    commits: list[dict] = []
    seen_shas: set[str] = set()
    url = f"https://api.github.com/users/{github_username}/events?per_page=100"

    with httpx.Client(timeout=12.0) as client:
        resp = client.get(url, headers=headers)
        if resp.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail=f"GitHub user '{github_username}' was not found.",
            )
        resp.raise_for_status()
        events = resp.json()

    if not isinstance(events, list):
        return []

    for event in events:
        if event.get("type") != "PushEvent":
            continue
        created_at = str(event.get("created_at") or "")
        if not created_at.startswith(target_date):
            continue
        repo_name = (event.get("repo") or {}).get("name") or "unknown/repo"
        payload = event.get("payload") or {}
        for c in payload.get("commits") or []:
            sha = str(c.get("sha") or "")
            if not sha or sha in seen_shas:
                continue
            seen_shas.add(sha)
            short_sha = sha[:7]
            commits.append(
                {
                    "repo": repo_name,
                    "sha": short_sha,
                    "message": str(c.get("message") or "").split("\n")[0],
                    "url": f"https://github.com/{repo_name}/commit/{sha}",
                    "timestamp": created_at,
                }
            )
    return commits


@router.get("/github-check")
def check_github_commits(
    date: Optional[str] = Query(default=None, description="Date in YYYY-MM-DD format"),
    username: Optional[str] = Query(default=None, description="Optional GitHub username override"),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    target_date = (date or datetime.now(timezone.utc).strftime("%Y-%m-%d")).strip()
    gh_user = (username or "").strip() or _resolve_github_username(db, current_user)
    if not gh_user:
        raise HTTPException(
            status_code=400,
            detail="No GitHub username linked. Enter your GitHub username to verify commits.",
        )

    # Persist handle for convenience if user provided their own and didn't have one yet
    if username and username.strip() and not current_user.github_username:
        current_user.github_username = username.strip()
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof and not prof.github_username:
            prof.github_username = username.strip()
        db.commit()

    try:
        commits = _fetch_github_commits_for_date(gh_user, target_date)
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
    log_date = (payload.log_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")).strip()
    summary = payload.summary_today.strip()
    if not summary:
        raise HTTPException(status_code=400, detail="Daily summary is required.")

    if payload.github_username and payload.github_username.strip():
        handle = payload.github_username.strip().lstrip("@")
        current_user.github_username = handle
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof:
            prof.github_username = handle

    commits = payload.github_commits if isinstance(payload.github_commits, list) else []
    count = len(commits)
    entry = DailyWorkLog(
        user_id=current_user.id,
        log_date=log_date,
        summary_today=summary,
        blockers=(payload.blockers or "").strip() or None,
        plan_tomorrow=(payload.plan_tomorrow or "").strip() or None,
        github_commits_count=count,
        github_commits_json=commits,
        is_commit_verified=count > 0,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "user_id": entry.user_id,
        "user_name": current_user.name,
        "user_email": current_user.email,
        "github_username": _resolve_github_username(db, current_user),
        "log_date": entry.log_date,
        "summary_today": entry.summary_today,
        "blockers": entry.blockers,
        "plan_tomorrow": entry.plan_tomorrow,
        "github_commits_count": entry.github_commits_count,
        "github_commits_json": entry.github_commits_json or [],
        "is_commit_verified": entry.is_commit_verified,
        "created_at": entry.created_at,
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
    users_map = {u.id: u for u in db.query(User).filter(User.id.in_(user_ids)).all()} if user_ids else {}
    profs_map = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(user_ids)).all()}
        if user_ids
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

        out.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "user_name": u.name if u else "Member",
                "user_email": u.email if u else "",
                "display_role": display_role,
                "github_username": (u.github_username if u else None) or (p.github_username if p else None),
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

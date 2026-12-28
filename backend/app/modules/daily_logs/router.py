from datetime import datetime, timedelta, timezone
import re
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, HrProfile, DailyWorkLog
from app.api import deps
from app.core.config import settings
from app.shared.rbac import resolve_user_role

router = APIRouter()

_REPO_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_IST = timezone(timedelta(hours=5, minutes=30))


class GitHubHandlePayload(BaseModel):
    github_username: str


class DailyWorkLogCreate(BaseModel):
    log_date: Optional[str] = None
    summary_today: str
    blockers: Optional[str] = None
    plan_tomorrow: Optional[str] = None
    github_repo: Optional[str] = None
    github_commits: Optional[list[dict]] = None
    github_username: Optional[str] = None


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
            # Empty repository has no commits yet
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


@router.get("/github-repos")
def list_github_repos(
    _: User = Depends(deps.get_current_active_user),
):
    results: list[dict] = []
    seen: set[str] = set()

    def _add_public_repo(repo_obj: dict) -> None:
        if repo_obj.get("private", False):
            return
        cleaned = str(repo_obj.get("full_name") or "").strip()
        if not cleaned:
            return
        key = cleaned.lower()
        if key in seen:
            return
        seen.add(key)
        results.append({"full_name": cleaned, "private": False})

    headers = _github_headers()
    org = (settings.GITHUB_ORG or "").strip()
    token = (settings.GITHUB_TOKEN or "").strip()

    with httpx.Client(timeout=12.0) as client:
        if org:
            try:
                resp = client.get(
                    f"https://api.github.com/orgs/{org}/repos",
                    headers=headers,
                    params={"type": "public", "per_page": 100, "sort": "updated"},
                )
                resp.raise_for_status()
                org_repos = resp.json()
                if isinstance(org_repos, list):
                    for r in org_repos:
                        if isinstance(r, dict):
                            _add_public_repo(r)
            except Exception:
                pass

        if token:
            try:
                resp = client.get(
                    "https://api.github.com/user/repos",
                    headers=headers,
                    params={
                        "type": "public",
                        "per_page": 100,
                        "sort": "updated",
                        "affiliation": "owner,collaborator,organization_member",
                    },
                )
                resp.raise_for_status()
                user_repos = resp.json()
                if isinstance(user_repos, list):
                    for r in user_repos:
                        if isinstance(r, dict):
                            _add_public_repo(r)
            except Exception:
                pass

    return results


@router.get("/github-check")
def check_github_commits(
    repo: str = Query(..., description="Target repository in owner/repo format"),
    date: Optional[str] = Query(default=None, description="Date in YYYY-MM-DD format (IST)"),
    github_username: Optional[str] = Query(default=None, description="Optional GitHub username override"),
    username: Optional[str] = Query(default=None, description="Alias for github_username"),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    repo_clean = repo.strip()
    if not _REPO_PATTERN.match(repo_clean):
        raise HTTPException(
            status_code=400,
            detail="Invalid repository format. Use owner/repo (e.g. codeVstudio/CRM).",
        )

    target_date = (date or datetime.now(_IST).strftime("%Y-%m-%d")).strip()
    override = (github_username or username or "").strip().lstrip("@")
    gh_user = override or _resolve_github_username(db, current_user)
    if not gh_user:
        raise HTTPException(
            status_code=400,
            detail="No GitHub username linked. Enter your GitHub username to verify commits.",
        )

    # Persist handle for convenience if user provided their own and didn't have one yet
    if override and not current_user.github_username:
        current_user.github_username = override
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof and not prof.github_username:
            prof.github_username = override
        db.commit()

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
    log_date = (payload.log_date or datetime.now(_IST).strftime("%Y-%m-%d")).strip()
    summary = payload.summary_today.strip()
    if not summary:
        raise HTTPException(status_code=400, detail="Daily summary is required.")

    if payload.github_username and payload.github_username.strip():
        handle = payload.github_username.strip().lstrip("@")
        current_user.github_username = handle
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof:
            prof.github_username = handle

    repo_val = (payload.github_repo or "").strip() or None
    commits = payload.github_commits if isinstance(payload.github_commits, list) else []
    count = len(commits)
    entry = DailyWorkLog(
        user_id=current_user.id,
        log_date=log_date,
        summary_today=summary,
        blockers=(payload.blockers or "").strip() or None,
        plan_tomorrow=(payload.plan_tomorrow or "").strip() or None,
        github_repo=repo_val,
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
        "github_repo": entry.github_repo,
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
                "github_repo": r.github_repo,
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

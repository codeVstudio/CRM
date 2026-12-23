import secrets
from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import ProjectBrief, Proposal, Project, Milestone, Company, Activity, User
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.rbac import require_module_write, resolve_user_role

router = APIRouter()


class BriefV2Create(BaseModel):
    company_id: Optional[int] = None
    title: str
    goals: Optional[str] = None
    scope: Optional[str] = None
    tech_stack: Optional[str] = None
    budget: Optional[str] = None
    currency: str = "INR"
    deadline: Optional[str] = None


class ProposalV2Create(BaseModel):
    company_id: int
    deal_id: Optional[int] = None
    title: str
    content: Optional[str] = None
    currency: str = "INR"
    line_items: list[dict[str, Any]] = []
    milestones: list[dict[str, Any]] = []


class ProposalAcceptPayload(BaseModel):
    signed_by: str


@router.get("/briefs-v2")
def list_briefs_v2(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role == "hr":
        raise HTTPException(status_code=403, detail="HR cannot access project briefs.")
    if role == "user":
        if not current_user.company_id:
            return []
        return db.query(ProjectBrief).filter(ProjectBrief.company_id == current_user.company_id).order_by(ProjectBrief.created_at.desc()).all()
    return db.query(ProjectBrief).order_by(ProjectBrief.created_at.desc()).all()


@router.post("/briefs-v2")
def create_brief_v2(
    payload: BriefV2Create,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    brief = ProjectBrief(
        company_id=payload.company_id or user.company_id,
        user_id=user.id,
        title=payload.title,
        goals=payload.goals,
        overview=payload.scope,
        tech_stack=payload.tech_stack,
        budget=payload.budget,
        currency=payload.currency,
        deadline=payload.deadline,
        share_token=secrets.token_urlsafe(24),
        status="draft",
    )
    db.add(brief)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="brief", entity_id=brief.id)
    db.commit()
    db.refresh(brief)
    return brief


@router.get("/public/brief/{token}")
def get_public_brief(token: str, db: Session = Depends(get_db)):
    brief = db.query(ProjectBrief).filter(ProjectBrief.share_token == token).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief link not found")
    return {
        "id": brief.id,
        "title": brief.title,
        "goals": brief.goals,
        "overview": brief.overview,
        "tech_stack": brief.tech_stack,
        "budget": brief.budget,
        "currency": brief.currency,
        "deadline": brief.deadline,
        "status": brief.status,
    }


@router.post("/public/brief/{token}")
def submit_public_brief(token: str, payload: BriefV2Create, db: Session = Depends(get_db)):
    brief = db.query(ProjectBrief).filter(ProjectBrief.share_token == token).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief link not found")
    brief.title = payload.title or brief.title
    brief.goals = payload.goals
    brief.overview = payload.scope
    brief.tech_stack = payload.tech_stack
    brief.budget = payload.budget
    brief.deadline = payload.deadline
    brief.status = "submitted"
    db.commit()
    return {"submitted": True, "brief_id": brief.id}


@router.get("/proposals-v2")
def list_proposals_v2(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role == "hr":
        raise HTTPException(status_code=403, detail="HR cannot access proposals.")
    if role == "user":
        if not current_user.company_id:
            return []
        return db.query(Proposal).filter(Proposal.company_id == current_user.company_id).order_by(Proposal.created_at.desc()).all()
    return db.query(Proposal).order_by(Proposal.created_at.desc()).all()


@router.post("/proposals-v2")
def create_proposal_v2(
    payload: ProposalV2Create,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    total = sum(int(i.get("qty", 1)) * int(i.get("unit_price", 0)) for i in payload.line_items)
    if total == 0 and payload.milestones:
        total = sum(int(m.get("amount", 0)) for m in payload.milestones)

    prop = Proposal(
        company_id=payload.company_id,
        deal_id=payload.deal_id,
        title=payload.title,
        content=payload.content,
        currency=payload.currency,
        line_items=payload.line_items,
        milestones=payload.milestones,
        total_amount=total,
        share_token=secrets.token_urlsafe(24),
        status="sent",
        version=1,
    )
    db.add(prop)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="proposal", entity_id=prop.id, company_id=prop.company_id)
    db.commit()
    db.refresh(prop)
    return prop


@router.post("/proposals-v2/{prop_id}/new-version")
def create_proposal_version(
    prop_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    old = db.query(Proposal).filter(Proposal.id == prop_id).first()
    if not old:
        raise HTTPException(status_code=404, detail="Proposal not found")
    new_prop = Proposal(
        company_id=old.company_id,
        deal_id=old.deal_id,
        title=old.title,
        content=old.content,
        currency=old.currency,
        line_items=old.line_items,
        milestones=old.milestones,
        total_amount=old.total_amount,
        version=(old.version or 1) + 1,
        share_token=secrets.token_urlsafe(24),
        status="draft",
    )
    db.add(new_prop)
    db.commit()
    db.refresh(new_prop)
    return new_prop


@router.get("/public/proposal/{token}")
def view_public_proposal(token: str, db: Session = Depends(get_db)):
    prop = db.query(Proposal).filter(Proposal.share_token == token).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Proposal link not found")
    comp = db.query(Company).filter(Company.id == prop.company_id).first() if prop.company_id else None
    return {
        "id": prop.id,
        "title": prop.title,
        "company_name": comp.name if comp else "Client",
        "version": prop.version or 1,
        "status": prop.status,
        "currency": prop.currency or "INR",
        "content": prop.content,
        "line_items": prop.line_items or [],
        "milestones": prop.milestones or [],
        "total_amount": prop.total_amount or 0,
        "signed_by": prop.signed_by,
        "signed_at": prop.signed_at,
    }


@router.post("/proposals-v2/{prop_id}/accept")
def accept_proposal_and_create_project(
    prop_id: int,
    payload: ProposalAcceptPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_module_write("proposals")),
):
    prop = db.query(Proposal).filter(Proposal.id == prop_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Proposal not found")
    role = resolve_user_role(user)
    if role == "user" and user.company_id != prop.company_id:
        raise HTTPException(status_code=403, detail="Access restricted to your own company.")
    if prop.status == "accepted" or prop.project_id:
        raise HTTPException(status_code=409, detail="Proposal has already been accepted.")

    prop.status = "accepted"
    prop.signed_by = payload.signed_by
    prop.signed_at = datetime.now(timezone.utc)

    # Auto-create Project on acceptance
    project = Project(
        name=prop.title,
        description=prop.content or "Created automatically from accepted proposal.",
        status="active",
        health="on_track",
        budget=prop.total_amount or 0,
        actual_cost=0,
        currency=prop.currency or "INR",
        company_id=prop.company_id or user.company_id or 1,
        user_id=user.id,
    )
    db.add(project)
    db.flush()
    prop.project_id = project.id

    for idx, ms in enumerate(prop.milestones or []):
        db.add(
            Milestone(
                name=ms.get("title", f"Milestone {idx + 1}"),
                amount=int(ms.get("amount", 0)),
                display_order=idx + 1,
                project_id=project.id,
                company_id=project.company_id,
                status="pending",
            )
        )

    db.add(
        Activity(
            entity_type="company",
            entity_id=project.company_id,
            company_id=project.company_id,
            activity_type="system",
            subject=f"Proposal '{prop.title}' e-signed by {payload.signed_by}",
            body=f"Auto-created Project #{project.id} with {len(prop.milestones or [])} milestones.",
            actor_id=user.id,
        )
    )
    record_audit_log(db, actor_id=user.id, action="accept_proposal", entity_type="proposal", entity_id=prop.id, company_id=project.company_id)
    db.commit()
    return {"proposal_id": prop.id, "project_id": project.id, "status": "accepted"}

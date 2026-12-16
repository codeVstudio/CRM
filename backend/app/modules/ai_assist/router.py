from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import get_db
from app.db.models import User, Lead, Deal
from app.api import deps

router = APIRouter()


class EmailDraftRequest(BaseModel):
    recipient_name: str
    company_name: str
    goal: str = "follow_up"
    context: Optional[str] = None


class CommandRequest(BaseModel):
    prompt: str


def _next_best_action_for_deal(deal: Deal) -> str:
    stage = (deal.stage or "").lower()
    if stage == "discovery":
        return "Send Project Brief intake link and confirm budget & timeline in 20-min call."
    if stage == "briefing":
        return "Convert approved brief into a milestone-based Proposal with INR pricing."
    if stage == "proposal":
        return "Share 5-minute Loom walkthrough and confirm e-signature timeline."
    if stage == "negotiation":
        return "Offer 40/40/20 milestone payment split and lock start date."
    if stage == "won":
        return "Kick off Project onboarding and issue Milestone 1 invoice."
    return "Log discovery note and schedule follow-up."


@router.post("/lead-summary/{lead_id}")
def summarize_lead(
    lead_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(deps.get_current_active_user),
):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        return {"summary": "Lead not found.", "provider": "rule_based"}

    score = lead.lead_score or 50
    tier = "High-intent" if score >= 75 else "Warm" if score >= 50 else "Early-stage"
    summary = (
        f"{tier} prospect ({lead.business_name}) in {lead.industry or 'Software'} "
        f"sourced via {lead.source or 'direct'}. Estimated value ₹{(lead.estimated_value or 0):,}. "
        f"Recommended next step: {'Fast-track discovery call & send Project Brief link' if score >= 70 else 'Send tailored case study email sequence'}."
    )
    return {"lead_id": lead_id, "summary": summary, "provider": settings.LLM_PROVIDER}


@router.post("/email-draft")
def draft_email(
    req: EmailDraftRequest,
    _: User = Depends(deps.get_current_active_user),
):
    if req.goal == "proposal":
        subject = f"Proposal & Roadmap for {req.company_name} — codeVstudio"
        body = (
            f"Hi {req.recipient_name},\n\n"
            f"Following our discussion, I've prepared a milestone-based proposal for {req.company_name}. "
            f"{req.context or 'It includes architecture, UI/UX design system, and full-stack delivery.'}\n\n"
            f"You can review and e-sign directly from your client portal link.\n\nWarm regards,\ncodeVstudio Team"
        )
    else:
        subject = f"Quick follow-up: {req.company_name} x codeVstudio"
        body = (
            f"Hi {req.recipient_name},\n\n"
            f"Wanted to check in on {req.context or 'your upcoming product build'} for {req.company_name}. "
            f"Happy to share a short prototype plan or jump on a 15-minute call this week.\n\nBest,\ncodeVstudio Team"
        )
    return {"subject": subject, "body": body, "provider": settings.LLM_PROVIDER}


@router.get("/next-best-action/{deal_id}")
def get_next_best_action(
    deal_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(deps.get_current_active_user),
):
    deal = db.query(Deal).filter(Deal.id == deal_id).first()
    if not deal:
        return {"deal_id": deal_id, "action": "Review deal details and log next activity."}
    return {"deal_id": deal_id, "action": _next_best_action_for_deal(deal), "provider": settings.LLM_PROVIDER}


@router.post("/command")
def interpret_command(
    req: CommandRequest,
    _: User = Depends(deps.get_current_active_user),
):
    p = req.prompt.lower().strip()
    if "invoice" in p:
        return {"intent": "navigate", "target": "/finance", "reply": "Opening Finance & Invoices."}
    if "overdue" in p or "task" in p:
        return {"intent": "navigate", "target": "/tasks", "reply": "Opening Tasks filtered by priority."}
    if "lead" in p:
        return {"intent": "navigate", "target": "/leads", "reply": "Opening Leads workspace."}
    if "deal" in p or "pipeline" in p:
        return {"intent": "navigate", "target": "/deals", "reply": "Opening Pipeline Kanban board."}
    return {"intent": "search", "target": "/", "reply": f"Ready to assist with '{req.prompt}'."}

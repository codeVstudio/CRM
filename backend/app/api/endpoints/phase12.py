from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from datetime import datetime
import os
import re

from app.db.database import get_db
from app.db.models import User, Lead, ResearchReport, Opportunity, OutreachDraft, Proposal, AuditLog
from app.schemas.phase12 import (
    LeadCreate, LeadUpdate, LeadResponse,
    ResearchReportCreate, ResearchReportResponse,
    OpportunityCreate, OpportunityUpdate, OpportunityResponse,
    OutreachDraftCreate, OutreachDraftUpdate, OutreachDraftResponse,
    DiscoveryRequest
)
from app.api import deps
from app.core.config import settings
from app.core.providers import discover_businesses, extract_website_text, generate_research, send_email, is_safe_url

router = APIRouter()

# --- HELPER LOGGING ---
def log_audit(db: Session, action: str, entity_type: str, entity_id: int, actor_id: int, details: str = None):
    log = AuditLog(
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        actor_id=actor_id,
        details={"info": details} if details else None
    )
    db.add(log)
    db.commit()

# --- LEADS ---
@router.post("/leads", response_model=LeadResponse)
def create_lead(lead_in: LeadCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    # Duplicate detection by URL
    if lead_in.website_url:
        existing = db.query(Lead).filter(Lead.website_url == lead_in.website_url).first()
        if existing:
            raise HTTPException(status_code=400, detail="Lead with this website URL already exists.")
            
    lead = Lead(**lead_in.model_dump())
    db.add(lead)
    db.commit()
    db.refresh(lead)
    log_audit(db, "CREATE", "Lead", lead.id, current_user.id, f"Created lead {lead.business_name}")
    return lead

@router.get("/leads", response_model=List[LeadResponse])
def get_leads(stage: str = None, search: str = None, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    q = db.query(Lead)
    if stage:
        q = q.filter(Lead.acquisition_stage == stage)
    if search:
        q = q.filter(Lead.business_name.ilike(f"%{search}%"))
    return q.order_by(Lead.created_at.desc()).all()

@router.get("/leads/{lead_id}", response_model=LeadResponse)
def get_lead(lead_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead

@router.patch("/leads/{lead_id}", response_model=LeadResponse)
def update_lead(lead_id: int, lead_in: LeadUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
        
    for key, value in lead_in.model_dump(exclude_unset=True).items():
        setattr(lead, key, value)
        
    db.commit()
    db.refresh(lead)
    log_audit(db, "UPDATE", "Lead", lead.id, current_user.id, f"Updated lead {lead.business_name}")
    return lead

# --- DISCOVERY ---
@router.post("/discovery/run")
def run_discovery(req: DiscoveryRequest, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    provider_key = os.getenv("ACQUISITION_DISCOVERY_API_KEY")
    if not provider_key:
        return {
            "status": "provider_not_configured",
            "message": "Discovery provider is not configured. Please set ACQUISITION_DISCOVERY_API_KEY and ACQUISITION_DISCOVERY_CX.",
            "results": []
        }
    
    try:
        results = discover_businesses(req.industry, req.location, provider_key)
        return {
            "status": "success",
            "message": "Discovery provider accessed successfully.",
            "results": results
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Provider error: {str(e)}")

# --- RESEARCH ---
@router.post("/research/run", response_model=ResearchReportResponse)
def run_research(lead_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
        
    provider_key = os.getenv("ACQUISITION_AI_API_KEY")
    if not provider_key:
        raise HTTPException(
            status_code=503, 
            detail="provider_not_configured: AI Provider not configured. Set ACQUISITION_AI_API_KEY to run automated research."
        )
    
    try:
        website_text = extract_website_text(lead.website_url)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Unsafe URL or extraction failed: {str(e)}")
        
    try:
        content = generate_research(lead.business_name, lead.industry or "General", website_text, provider_key)
        confidence = content.get("confidence", 50)
        
        # Retain source references
        content["evidence_urls"] = [lead.website_url] if lead.website_url else []
        
        report = ResearchReport(
            lead_id=lead.id,
            content=content,
            confidence=confidence
        )
        db.add(report)
        lead.research_status = "completed"
        db.commit()
        db.refresh(report)
        log_audit(db, "CREATE", "ResearchReport", report.id, current_user.id, "Generated real AI research report")
        return report
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Provider error: {str(e)}")

@router.get("/research/{lead_id}", response_model=List[ResearchReportResponse])
def get_research_reports(lead_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    return db.query(ResearchReport).filter(ResearchReport.lead_id == lead_id).order_by(ResearchReport.created_at.desc()).all()


# --- OPPORTUNITIES ---
@router.post("/opportunities", response_model=OpportunityResponse)
def create_opportunity(opp_in: OpportunityCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    opp = Opportunity(**opp_in.model_dump())
    db.add(opp)
    db.commit()
    db.refresh(opp)
    log_audit(db, "CREATE", "Opportunity", opp.id, current_user.id, f"Identified opportunity: {opp.title}")
    return opp

@router.get("/opportunities/{lead_id}", response_model=List[OpportunityResponse])
def get_opportunities(lead_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    return db.query(Opportunity).filter(Opportunity.lead_id == lead_id).all()

@router.patch("/opportunities/{opp_id}", response_model=OpportunityResponse)
def update_opportunity(opp_id: int, opp_in: OpportunityUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
        
    for key, value in opp_in.model_dump(exclude_unset=True).items():
        setattr(opp, key, value)
        
    db.commit()
    db.refresh(opp)
    return opp


# --- OUTREACH DRAFTS ---
@router.post("/outreach", response_model=OutreachDraftResponse)
def create_outreach_draft(draft_in: OutreachDraftCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    draft = OutreachDraft(**draft_in.model_dump())
    db.add(draft)
    db.commit()
    db.refresh(draft)
    log_audit(db, "CREATE", "OutreachDraft", draft.id, current_user.id, "Created outreach draft")
    return draft

@router.get("/outreach/{lead_id}", response_model=List[OutreachDraftResponse])
def get_outreach_drafts(lead_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    return db.query(OutreachDraft).filter(OutreachDraft.lead_id == lead_id).all()

@router.patch("/outreach/{draft_id}/approve", response_model=OutreachDraftResponse)
def approve_and_send_outreach(draft_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
        
    draft.status = "approved"
    draft.approved_by = current_user.id
    draft.approved_at = datetime.utcnow()
    
    # Requirement: "Outreach must remain a separate workflow: Send only after a separate explicit send action."
    # Since this endpoint is `approve`, we just approve. The frontend will hit a `send` endpoint next.
    # We will modify this to just approve. Let's create a send endpoint below.
    log_audit(db, "APPROVE", "OutreachDraft", draft.id, current_user.id, "Approved outreach")
    db.commit()
    db.refresh(draft)
    return draft

@router.post("/outreach/{draft_id}/send", response_model=OutreachDraftResponse)
def send_outreach_draft(draft_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
        
    if draft.status != "approved":
        raise HTTPException(status_code=400, detail="Draft must be approved before sending")
        
    provider_key = os.getenv("ACQUISITION_EMAIL_API_KEY") or settings.EMAIL_API_KEY
    if not settings.smtp_configured and not provider_key:
        raise HTTPException(status_code=503, detail="provider_not_configured: Email provider not configured.")
        
    # Check duplicate send
    if draft.sent_at:
        raise HTTPException(status_code=400, detail="Draft already sent")
        
    try:
        subject = f"Connecting regarding {draft.lead.business_name if draft.lead else 'your business'}"
        msg_id = send_email(draft.recipient_info, subject, draft.content, provider_key)
        
        draft.status = "sent"
        draft.sent_at = datetime.utcnow()
        draft.provider_reference = msg_id
        log_audit(db, "SEND", "OutreachDraft", draft.id, current_user.id, f"Sent outreach via provider (ID: {msg_id})")
        
        db.commit()
        db.refresh(draft)
        return draft
    except Exception as e:
        draft.status = "failed"
        db.commit()
        raise HTTPException(status_code=502, detail=f"Failed to send email: {str(e)}")

# --- CONFIGURATION STATUS ---
@router.get("/config")
def get_config_status(current_user: User = Depends(deps.get_current_admin)):
    return {
        "discovery_api_configured": bool(os.getenv("ACQUISITION_DISCOVERY_API_KEY")),
        "ai_api_configured": bool(os.getenv("ACQUISITION_AI_API_KEY")),
        "email_api_configured": bool(
            settings.smtp_configured
            or os.getenv("ACQUISITION_EMAIL_API_KEY")
            or settings.EMAIL_API_KEY
        ),
        "smtp_configured": settings.smtp_configured,
    }

from pydantic import BaseModel, ConfigDict
from typing import Optional, Any, Dict, List
from datetime import datetime

# --- LEAD ---
class LeadBase(BaseModel):
    business_name: str
    website_url: Optional[str] = None
    industry: Optional[str] = None
    description: Optional[str] = None
    contact_details: Optional[Dict[str, Any]] = None
    location: Optional[str] = None
    source: Optional[str] = None
    source_url: Optional[str] = None
    research_status: Optional[str] = "none"
    acquisition_stage: Optional[str] = "new"
    priority: Optional[str] = "medium"
    lead_score: Optional[int] = None
    score_explanation: Optional[str] = None
    assigned_to: Optional[int] = None
    notes: Optional[str] = None
    next_follow_up: Optional[datetime] = None

class LeadCreate(LeadBase):
    pass

class LeadUpdate(BaseModel):
    business_name: Optional[str] = None
    website_url: Optional[str] = None
    industry: Optional[str] = None
    description: Optional[str] = None
    contact_details: Optional[Dict[str, Any]] = None
    location: Optional[str] = None
    research_status: Optional[str] = None
    acquisition_stage: Optional[str] = None
    priority: Optional[str] = None
    lead_score: Optional[int] = None
    score_explanation: Optional[str] = None
    assigned_to: Optional[int] = None
    notes: Optional[str] = None
    next_follow_up: Optional[datetime] = None

class LeadResponse(LeadBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- RESEARCH REPORT ---
class ResearchReportBase(BaseModel):
    content: Dict[str, Any]
    confidence: Optional[int] = None

class ResearchReportCreate(ResearchReportBase):
    lead_id: int

class ResearchReportResponse(ResearchReportBase):
    id: int
    lead_id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# --- OPPORTUNITY ---
class OpportunityBase(BaseModel):
    title: str
    description: Optional[str] = None
    potential_service: Optional[str] = None
    evidence: Optional[str] = None
    fit_score: Optional[int] = None
    confidence: Optional[int] = None
    explanation: Optional[str] = None
    status: Optional[str] = "new"

class OpportunityCreate(OpportunityBase):
    lead_id: int
    research_report_id: Optional[int] = None

class OpportunityUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    potential_service: Optional[str] = None
    evidence: Optional[str] = None
    fit_score: Optional[int] = None
    confidence: Optional[int] = None
    explanation: Optional[str] = None
    status: Optional[str] = None

class OpportunityResponse(OpportunityBase):
    id: int
    lead_id: int
    research_report_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- OUTREACH DRAFT ---
class OutreachDraftBase(BaseModel):
    channel: str
    recipient_info: str
    content: str
    status: Optional[str] = "draft"

class OutreachDraftCreate(OutreachDraftBase):
    lead_id: int
    opportunity_id: Optional[int] = None
    proposal_id: Optional[int] = None

class OutreachDraftUpdate(BaseModel):
    channel: Optional[str] = None
    recipient_info: Optional[str] = None
    content: Optional[str] = None
    status: Optional[str] = None

class OutreachDraftResponse(OutreachDraftBase):
    id: int
    lead_id: int
    opportunity_id: Optional[int] = None
    proposal_id: Optional[int] = None
    approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None
    sent_at: Optional[datetime] = None
    provider_reference: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- DISCOVERY ---
class DiscoveryRequest(BaseModel):
    industry: str
    location: Optional[str] = None
    services: Optional[str] = None
    count: int = 5

from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional
from datetime import datetime

VALID_BRIEF_STATUSES = {"draft", "submitted", "under_review", "approved", "rejected", "converted"}

class ProjectBriefBase(BaseModel):
    title: str
    overview: Optional[str] = None
    service_type: Optional[str] = None
    industry: Optional[str] = None
    target_audience: Optional[str] = None
    features: Optional[str] = None
    tech_stack: Optional[str] = None
    budget: Optional[str] = None
    deadline: Optional[str] = None
    requirements: Optional[str] = None

class ProjectBriefCreate(ProjectBriefBase):
    pass

class ProjectBriefUpdate(BaseModel):
    title: Optional[str] = None
    overview: Optional[str] = None
    service_type: Optional[str] = None
    industry: Optional[str] = None
    target_audience: Optional[str] = None
    features: Optional[str] = None
    tech_stack: Optional[str] = None
    budget: Optional[str] = None
    deadline: Optional[str] = None
    requirements: Optional[str] = None

class ProjectBriefReview(BaseModel):
    status: str
    admin_note: Optional[str] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v not in VALID_BRIEF_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {VALID_BRIEF_STATUSES}")
        return v

class ProjectBriefResponse(ProjectBriefBase):
    id: int
    status: str
    admin_note: Optional[str] = None
    company_id: int
    user_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    model_config = ConfigDict(from_attributes=True)

from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional
from datetime import datetime

VALID_PROJECT_STATUSES = {"planned", "in_progress", "on_hold", "completed", "cancelled"}
VALID_PROJECT_PRIORITIES = {"low", "medium", "high", "urgent"}

class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    status: Optional[str] = "planned"
    priority: Optional[str] = "medium"
    start_date: Optional[datetime] = None
    deadline: Optional[datetime] = None

class ProjectCreate(ProjectBase):
    company_id: int
    brief_id: Optional[int] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_PROJECT_STATUSES:
            raise ValueError(f"Invalid status.")
        return v
        
    @field_validator('priority')
    def validate_priority(cls, v):
        if v and v not in VALID_PROJECT_PRIORITIES:
            raise ValueError(f"Invalid priority.")
        return v

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    start_date: Optional[datetime] = None
    deadline: Optional[datetime] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_PROJECT_STATUSES:
            raise ValueError(f"Invalid status.")
        return v
        
    @field_validator('priority')
    def validate_priority(cls, v):
        if v and v not in VALID_PROJECT_PRIORITIES:
            raise ValueError(f"Invalid priority.")
        return v

class ProjectResponse(ProjectBase):
    id: int
    company_id: int
    brief_id: Optional[int] = None
    user_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    model_config = ConfigDict(from_attributes=True)

from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional, Any
from datetime import datetime

# Task Schemas
VALID_TASK_STATUSES = {"todo", "in_progress", "in_review", "completed", "blocked"}
VALID_TASK_PRIORITIES = {"low", "medium", "high", "urgent"}

class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    status: Optional[str] = "todo"
    priority: Optional[str] = "medium"
    start_date: Optional[datetime] = None
    due_date: Optional[datetime] = None
    assigned_user_id: Optional[int] = None

class TaskCreate(TaskBase):
    project_id: int

    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_TASK_STATUSES: raise ValueError("Invalid status")
        return v
        
    @field_validator('priority')
    def validate_priority(cls, v):
        if v and v not in VALID_TASK_PRIORITIES: raise ValueError("Invalid priority")
        return v

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    start_date: Optional[datetime] = None
    due_date: Optional[datetime] = None
    assigned_user_id: Optional[int] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_TASK_STATUSES: raise ValueError("Invalid status")
        return v
        
    @field_validator('priority')
    def validate_priority(cls, v):
        if v and v not in VALID_TASK_PRIORITIES: raise ValueError("Invalid priority")
        return v

class TaskResponse(TaskBase):
    id: int
    project_id: int
    company_id: int
    creator_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# Milestone Schemas
VALID_MILESTONE_STATUSES = {"pending", "in_progress", "completed", "cancelled"}

class MilestoneBase(BaseModel):
    name: str
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = "pending"
    display_order: Optional[int] = 0

class MilestoneCreate(MilestoneBase):
    project_id: int
    
    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_MILESTONE_STATUSES: raise ValueError("Invalid status")
        return v

class MilestoneUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = None
    display_order: Optional[int] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v and v not in VALID_MILESTONE_STATUSES: raise ValueError("Invalid status")
        return v

class MilestoneResponse(MilestoneBase):
    id: int
    project_id: int
    company_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# Deliverable Schemas
VALID_DELIVERABLE_STATUSES = {"draft", "submitted", "changes_requested", "approved"}

class DeliverableBase(BaseModel):
    title: str
    description: Optional[str] = None
    version: Optional[str] = None
    file_metadata: Optional[Any] = None
    submission_notes: Optional[str] = None

class DeliverableCreate(DeliverableBase):
    project_id: int

class DeliverableUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    version: Optional[str] = None
    file_metadata: Optional[Any] = None
    submission_notes: Optional[str] = None

class DeliverableReview(BaseModel):
    status: str
    review_comments: Optional[str] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v not in {"changes_requested", "approved"}: 
            raise ValueError("Invalid review status")
        return v

class DeliverableResponse(DeliverableBase):
    id: int
    project_id: int
    company_id: int
    status: str
    review_comments: Optional[str] = None
    reviewer_id: Optional[int] = None
    submitted_at: Optional[datetime] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

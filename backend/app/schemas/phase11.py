from pydantic import BaseModel, ConfigDict
from typing import Optional, Any
from datetime import datetime

class AuditLogBase(BaseModel):
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[Any] = None

class AuditLogCreate(AuditLogBase):
    company_id: Optional[int] = None

class AuditLogResponse(AuditLogBase):
    id: int
    actor_id: int
    company_id: Optional[int] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class CompanySettingBase(BaseModel):
    key: str
    value: str

class CompanySettingCreate(CompanySettingBase):
    company_id: int

class CompanySettingUpdate(BaseModel):
    value: str

class CompanySettingResponse(CompanySettingBase):
    id: int
    company_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class AnalyticsResponse(BaseModel):
    total_projects: int
    total_briefs: int
    total_invoices_paid: int
    total_revenue_cents: int
    active_users: int

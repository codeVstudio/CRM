from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional, List, Any
from datetime import datetime

# --- Proposals ---
class ProposalBase(BaseModel):
    title: str
    content: Optional[str] = None
    project_id: Optional[int] = None

class ProposalCreate(ProposalBase):
    company_id: int

class ProposalUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    status: Optional[str] = None

class ProposalResponse(ProposalBase):
    id: int
    status: str
    company_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- Contracts ---
class ContractBase(BaseModel):
    title: str
    content: Optional[str] = None
    project_id: Optional[int] = None

class ContractCreate(ContractBase):
    company_id: int

class ContractUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    status: Optional[str] = None

class ContractResponse(ContractBase):
    id: int
    status: str
    company_id: int
    accepted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- Invoices ---
class InvoiceBase(BaseModel):
    invoice_number: str
    due_date: Optional[datetime] = None
    subtotal: int = 0
    tax_amount: int = 0
    total_amount: int = 0
    line_items: Optional[Any] = None
    project_id: Optional[int] = None

class InvoiceCreate(InvoiceBase):
    company_id: int

class InvoiceUpdate(BaseModel):
    status: Optional[str] = None
    due_date: Optional[datetime] = None
    subtotal: Optional[int] = None
    tax_amount: Optional[int] = None
    total_amount: Optional[int] = None
    line_items: Optional[Any] = None

class InvoiceResponse(InvoiceBase):
    id: int
    status: str
    company_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- Payments ---
class PaymentBase(BaseModel):
    amount: int
    payment_method: Optional[str] = None
    invoice_id: int

class PaymentCreate(PaymentBase):
    company_id: int

class PaymentResponse(PaymentBase):
    id: int
    company_id: int
    payment_date: datetime
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from app.db.database import get_db
from app.db.models import User, Proposal, Contract, Invoice, Payment
from app.schemas.phase10 import (
    ProposalCreate, ProposalUpdate, ProposalResponse,
    ContractCreate, ContractUpdate, ContractResponse,
    InvoiceCreate, InvoiceUpdate, InvoiceResponse,
    PaymentCreate, PaymentResponse
)
from app.api import deps

router = APIRouter()

# --- PROPOSALS ---
@router.get("/proposals", response_model=List[ProposalResponse])
def get_proposals(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Proposal).filter(Proposal.company_id == company_id).order_by(Proposal.created_at.desc()).all()

@router.post("/proposals", response_model=ProposalResponse)
def create_proposal(prop_in: ProposalCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    prop = Proposal(**prop_in.model_dump())
    db.add(prop)
    db.commit()
    db.refresh(prop)
    return prop

@router.patch("/proposals/{prop_id}", response_model=ProposalResponse)
def update_proposal(prop_id: int, prop_in: ProposalUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    prop = db.query(Proposal).filter(Proposal.id == prop_id).first()
    if not prop: raise HTTPException(status_code=404, detail="Proposal not found")
    
    if not current_user.is_admin:
        if prop.company_id != current_user.company_id:
            raise HTTPException(status_code=403, detail="Not authorized")
        update_data = prop_in.model_dump(exclude_unset=True)
        if any(k != "status" for k in update_data.keys()):
            raise HTTPException(status_code=403, detail="Clients can only update status")
            
    for field, value in prop_in.model_dump(exclude_unset=True).items():
        setattr(prop, field, value)
        
    db.commit()
    db.refresh(prop)
    return prop

# --- CONTRACTS ---
@router.get("/contracts", response_model=List[ContractResponse])
def get_contracts(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Contract).filter(Contract.company_id == company_id).order_by(Contract.created_at.desc()).all()

@router.post("/contracts", response_model=ContractResponse)
def create_contract(contract_in: ContractCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    contract = Contract(**contract_in.model_dump())
    db.add(contract)
    db.commit()
    db.refresh(contract)
    return contract

@router.patch("/contracts/{contract_id}", response_model=ContractResponse)
def update_contract(contract_id: int, contract_in: ContractUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    contract = db.query(Contract).filter(Contract.id == contract_id).first()
    if not contract: raise HTTPException(status_code=404, detail="Contract not found")
    
    if not current_user.is_admin:
        if contract.company_id != current_user.company_id:
            raise HTTPException(status_code=403, detail="Not authorized")
        update_data = contract_in.model_dump(exclude_unset=True)
        if any(k != "status" for k in update_data.keys()):
            raise HTTPException(status_code=403, detail="Clients can only sign contracts")
        if update_data.get("status") == "signed":
            contract.accepted_at = datetime.utcnow()
            
    for field, value in contract_in.model_dump(exclude_unset=True).items():
        setattr(contract, field, value)
        
    db.commit()
    db.refresh(contract)
    return contract

# --- INVOICES ---
@router.get("/invoices", response_model=List[InvoiceResponse])
def get_invoices(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Invoice).filter(Invoice.company_id == company_id).order_by(Invoice.created_at.desc()).all()

@router.post("/invoices", response_model=InvoiceResponse)
def create_invoice(invoice_in: InvoiceCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    invoice = Invoice(**invoice_in.model_dump())
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice

@router.patch("/invoices/{invoice_id}", response_model=InvoiceResponse)
def update_invoice(invoice_id: int, invoice_in: InvoiceUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice: raise HTTPException(status_code=404, detail="Invoice not found")
    
    for field, value in invoice_in.model_dump(exclude_unset=True).items():
        setattr(invoice, field, value)
        
    db.commit()
    db.refresh(invoice)
    return invoice

# --- PAYMENTS ---
@router.get("/payments", response_model=List[PaymentResponse])
def get_payments(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_finance)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Payment).filter(Payment.company_id == company_id).order_by(Payment.created_at.desc()).all()

@router.post("/payments", response_model=PaymentResponse)
def create_payment(payment_in: PaymentCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    # Verify invoice belongs to company
    invoice = db.query(Invoice).filter(Invoice.id == payment_in.invoice_id).first()
    if not invoice or invoice.company_id != payment_in.company_id:
        raise HTTPException(status_code=400, detail="Invalid invoice_id for this company")
        
    payment = Payment(**payment_in.model_dump())
    db.add(payment)
    
    # Automatically update invoice status if it matches total_amount
    invoice.status = "paid"
    
    db.commit()
    db.refresh(payment)
    return payment

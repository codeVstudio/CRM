from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Invoice, Payment, Retainer, Expense, Company, User
from app.api import deps
from app.shared.audit import record_audit_log

router = APIRouter()


class InvoiceV2Create(BaseModel):
    company_id: int
    project_id: Optional[int] = None
    currency: str = "INR"
    tax_rate: float = 18.0
    due_date: Optional[datetime] = None
    line_items: list[dict[str, Any]]


class RetainerPayload(BaseModel):
    company_id: int
    title: str
    amount: int
    currency: str = "INR"
    billing_cycle: str = "monthly"
    next_invoice_date: Optional[datetime] = None


class ExpensePayload(BaseModel):
    project_id: Optional[int] = None
    company_id: Optional[int] = None
    category: str
    description: str
    amount: int
    currency: str = "INR"


def calculate_invoice_totals(line_items: list[dict[str, Any]], tax_rate: float) -> tuple[int, int, int]:
    subtotal = sum(int(round(float(i.get("qty", 1)) * float(i.get("unit_price", 0)))) for i in line_items)
    tax_amount = int(round(subtotal * (tax_rate / 100.0)))
    total_amount = subtotal + tax_amount
    return subtotal, tax_amount, total_amount


@router.get("/summary")
def finance_summary(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    invoices = db.query(Invoice).all()
    payments = db.query(Payment).all()
    expenses = db.query(Expense).all()
    retainers = db.query(Retainer).filter(Retainer.status == "active").all()

    total_invoiced = sum(i.total_amount for i in invoices)
    total_paid = sum(p.amount for p in payments)
    outstanding = sum(i.total_amount for i in invoices if i.status in ("sent", "overdue"))
    total_expenses = sum(e.amount for e in expenses)
    mrr = sum(r.amount for r in retainers)

    return {
        "currency": "INR",
        "total_invoiced": total_invoiced,
        "total_paid": total_paid,
        "outstanding": outstanding,
        "total_expenses": total_expenses,
        "net_profit": total_paid - total_expenses,
        "monthly_retainer_mrr": mrr,
    }


@router.get("/invoices")
def list_invoices_v2(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    rows = db.query(Invoice).order_by(Invoice.created_at.desc()).all()
    out = []
    for inv in rows:
        comp = db.query(Company).filter(Company.id == inv.company_id).first()
        out.append({
            "id": inv.id,
            "company_id": inv.company_id,
            "company_name": comp.name if comp else "Client",
            "project_id": inv.project_id,
            "invoice_number": inv.invoice_number,
            "status": inv.status,
            "currency": inv.currency or "INR",
            "subtotal": inv.subtotal,
            "tax_rate": inv.tax_rate if inv.tax_rate is not None else 18.0,
            "tax_amount": inv.tax_amount,
            "total_amount": inv.total_amount,
            "line_items": inv.line_items or [],
            "due_date": inv.due_date,
            "issued_at": inv.created_at,
        })
    return out


@router.post("/invoices")
def create_invoice_v2(
    payload: InvoiceV2Create,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    subtotal, tax_amount, total_amount = calculate_invoice_totals(payload.line_items, payload.tax_rate)
    count = db.query(Invoice).count() + 101
    inv = Invoice(
        invoice_number=f"INV-2026-{count:04d}",
        company_id=payload.company_id,
        project_id=payload.project_id,
        status="sent",
        currency=payload.currency,
        subtotal=subtotal,
        tax_rate=payload.tax_rate,
        tax_amount=tax_amount,
        total_amount=total_amount,
        line_items=payload.line_items,
        due_date=payload.due_date,
    )
    db.add(inv)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="invoice", entity_id=inv.id, company_id=inv.company_id)
    db.commit()
    db.refresh(inv)
    return inv


@router.post("/invoices/{invoice_id}/pay")
def record_invoice_payment(
    invoice_id: int,
    method: str = "NEFT/UPI",
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    pay = Payment(
        invoice_id=inv.id,
        company_id=inv.company_id,
        amount=inv.total_amount,
        payment_method=method,
    )
    inv.status = "paid"
    db.add(pay)
    record_audit_log(db, actor_id=user.id, action="pay", entity_type="invoice", entity_id=inv.id, company_id=inv.company_id)
    db.commit()
    return {"paid": True, "invoice_id": inv.id}


@router.get("/retainers")
def list_retainers(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(Retainer).order_by(Retainer.created_at.desc()).all()


@router.post("/retainers")
def create_retainer(
    payload: RetainerPayload,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    ret = Retainer(**payload.model_dump())
    db.add(ret)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="retainer", entity_id=ret.id, company_id=ret.company_id)
    db.commit()
    db.refresh(ret)
    return ret


@router.get("/expenses")
def list_expenses(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(Expense).order_by(Expense.incurred_at.desc()).all()


@router.post("/expenses")
def create_expense(
    payload: ExpensePayload,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    exp = Expense(**payload.model_dump())
    db.add(exp)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="expense", entity_id=exp.id)
    db.commit()
    db.refresh(exp)
    return exp

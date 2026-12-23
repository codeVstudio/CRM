from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Invoice, Payment, Retainer, Expense, Company, User
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.rbac import require_module_write, resolve_user_role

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
    subtotal_dec = sum(
        (
            Decimal(str(i.get("qty", 1))) * Decimal(str(i.get("unit_price", 0)))
            for i in line_items
        ),
        Decimal("0"),
    ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    tax_dec = (subtotal_dec * (Decimal(str(tax_rate)) / Decimal("100"))).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP
    )
    total_dec = subtotal_dec + tax_dec
    return int(subtotal_dec), int(tax_dec), int(total_dec)


def _next_invoice_number(db: Session) -> str:
    now = datetime.now(timezone.utc)
    fy_start = now.year if now.month >= 4 else now.year - 1
    prefix = f"INV-{str(fy_start)[-2:]}-"
    existing = (
        db.query(Invoice.invoice_number)
        .filter(Invoice.invoice_number.like(f"{prefix}%"))
        .all()
    )
    max_seq = 0
    for (num,) in existing:
        tail = str(num).replace(prefix, "")
        if tail.isdigit():
            max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:04d}"


@router.get("/summary")
def finance_summary(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role == "developer":
        raise HTTPException(status_code=403, detail="Role 'developer' cannot access financial summaries.")
    if role == "client":
        if not current_user.company_id:
            return {"currency": "INR", "total_invoiced": 0, "total_paid": 0, "outstanding": 0, "total_expenses": 0, "net_profit": 0, "monthly_retainer_mrr": 0}
        invoices = db.query(Invoice).filter(Invoice.company_id == current_user.company_id).all()
        payments = db.query(Payment).filter(Payment.company_id == current_user.company_id).all()
        return {
            "currency": "INR",
            "total_invoiced": sum(i.total_amount for i in invoices),
            "total_paid": sum(p.amount for p in payments),
            "outstanding": sum(i.total_amount for i in invoices if i.status in ("sent", "overdue")),
            "total_expenses": 0,
            "net_profit": 0,
            "monthly_retainer_mrr": 0,
        }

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
def list_invoices_v2(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role == "developer":
        raise HTTPException(status_code=403, detail="Role 'developer' cannot access invoices.")
    q = db.query(Invoice)
    if role == "client":
        if not current_user.company_id:
            return []
        q = q.filter(Invoice.company_id == current_user.company_id)
    rows = q.order_by(Invoice.created_at.desc()).all()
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
    user: User = Depends(require_module_write("finance")),
):
    subtotal, tax_amount, total_amount = calculate_invoice_totals(payload.line_items, payload.tax_rate)
    inv = Invoice(
        invoice_number=_next_invoice_number(db),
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
    user: User = Depends(require_module_write("finance")),
):
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status == "paid":
        raise HTTPException(status_code=409, detail="Invoice is already paid")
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
def list_retainers(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role == "developer":
        raise HTTPException(status_code=403, detail="Role 'developer' cannot access retainers.")
    if role == "client":
        if not current_user.company_id:
            return []
        return db.query(Retainer).filter(Retainer.company_id == current_user.company_id).order_by(Retainer.created_at.desc()).all()
    return db.query(Retainer).order_by(Retainer.created_at.desc()).all()


@router.post("/retainers")
def create_retainer(
    payload: RetainerPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_module_write("finance")),
):
    ret = Retainer(**payload.model_dump())
    db.add(ret)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="retainer", entity_id=ret.id, company_id=ret.company_id)
    db.commit()
    db.refresh(ret)
    return ret


@router.get("/expenses")
def list_expenses(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    role = resolve_user_role(current_user)
    if role in ("client", "developer"):
        raise HTTPException(status_code=403, detail=f"Role '{role}' cannot access expenses.")
    return db.query(Expense).order_by(Expense.incurred_at.desc()).all()


@router.post("/expenses")
def create_expense(
    payload: ExpensePayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_module_write("finance")),
):
    exp = Expense(**payload.model_dump())
    db.add(exp)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="expense", entity_id=exp.id)
    db.commit()
    db.refresh(exp)
    return exp

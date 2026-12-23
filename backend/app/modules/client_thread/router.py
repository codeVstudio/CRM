from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    Company,
    Contact,
    Deal,
    Activity,
    ProjectBrief,
    Proposal,
    Project,
    Milestone,
    Invoice,
    Payment,
    Contract,
    Message,
    FileItem,
    User,
)
from app.api import deps
from app.shared.rbac import resolve_user_role

router = APIRouter()


@router.get("/{company_id}")
def get_client_thread(
    company_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    role = resolve_user_role(current_user)
    if role == "client" and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Access restricted to your own company.")
    if role == "developer":
        raise HTTPException(status_code=403, detail="Developers do not have access to client thread.")
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Client company not found")

    events: list[dict] = []

    for a in db.query(Activity).filter(Activity.company_id == company_id).all():
        actor = db.query(User).filter(User.id == a.actor_id).first() if a.actor_id else None
        events.append({
            "id": f"act-{a.id}",
            "type": a.activity_type if a.activity_type in ("email", "call", "meeting", "note") else "note",
            "title": a.subject,
            "description": a.body,
            "timestamp": a.occurred_at.isoformat() if a.occurred_at else "",
            "actor": actor.name if actor else "System",
        })

    for b in db.query(ProjectBrief).filter(ProjectBrief.company_id == company_id).all():
        events.append({
            "id": f"brief-{b.id}",
            "type": "note",
            "title": f"Project Brief: {b.title}",
            "description": b.overview or b.goals,
            "timestamp": b.created_at.isoformat() if b.created_at else "",
            "badge": b.status,
        })

    for p in db.query(Proposal).filter(Proposal.company_id == company_id).all():
        events.append({
            "id": f"prop-{p.id}",
            "type": "proposal",
            "title": f"Proposal v{p.version or 1}: {p.title}",
            "description": p.content,
            "timestamp": p.created_at.isoformat() if p.created_at else "",
            "meta": f"₹{(p.total_amount or 0):,}",
            "badge": p.status,
        })

    for m in db.query(Milestone).filter(Milestone.company_id == company_id).all():
        events.append({
            "id": f"ms-{m.id}",
            "type": "milestone",
            "title": f"Milestone: {m.name}",
            "description": m.description,
            "timestamp": m.created_at.isoformat() if m.created_at else "",
            "badge": "Approved" if m.approved_by_client else m.status,
        })

    for inv in db.query(Invoice).filter(Invoice.company_id == company_id).all():
        events.append({
            "id": f"inv-{inv.id}",
            "type": "invoice",
            "title": f"Invoice {inv.invoice_number}",
            "description": f"Total ₹{inv.total_amount:,} ({inv.status})",
            "timestamp": inv.created_at.isoformat() if inv.created_at else "",
            "meta": inv.invoice_number,
            "badge": inv.status,
        })

    for pay in db.query(Payment).filter(Payment.company_id == company_id).all():
        events.append({
            "id": f"pay-{pay.id}",
            "type": "payment",
            "title": f"Payment Received — ₹{pay.amount:,}",
            "description": f"Method: {pay.payment_method or 'Bank Transfer'}",
            "timestamp": (pay.payment_date or pay.created_at).isoformat() if (pay.payment_date or pay.created_at) else "",
            "badge": "Paid",
        })

    for msg in db.query(Message).filter(Message.company_id == company_id).all():
        sender = db.query(User).filter(User.id == msg.sender_id).first()
        events.append({
            "id": f"msg-{msg.id}",
            "type": "email",
            "title": "Client Message",
            "description": msg.content,
            "timestamp": msg.created_at.isoformat() if msg.created_at else "",
            "actor": sender.name if sender else "Team",
        })

    for f in db.query(FileItem).filter(FileItem.company_id == company_id).all():
        events.append({
            "id": f"file-{f.id}",
            "type": "file",
            "title": f"File: {f.filename}",
            "description": f"Folder: {f.folder or 'General'}",
            "timestamp": f.created_at.isoformat() if f.created_at else "",
        })

    events.sort(key=lambda e: e.get("timestamp") or "", reverse=True)

    contacts = db.query(Contact).filter(Contact.company_id == company_id).all()
    deals = db.query(Deal).filter(Deal.company_id == company_id).all()
    projects = db.query(Project).filter(Project.company_id == company_id).all()
    contracts = db.query(Contract).filter(Contract.company_id == company_id).all()

    return {
        "company": company,
        "contacts": contacts,
        "deals": deals,
        "projects": projects,
        "contracts": contracts,
        "timeline": events,
    }

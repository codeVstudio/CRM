from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, Deal, Task, Invoice, Lead, Company
from app.api import deps

router = APIRouter()


@router.get("/pulse")
def get_pulse_feed(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    now = datetime.now(timezone.utc)
    items: list[dict] = []

    # 1. Deals at risk or needing attention
    deals = db.query(Deal).filter(Deal.stage.notin_(["won", "lost"])).order_by(Deal.value.desc()).limit(6).all()
    for d in deals:
        entered = d.stage_entered_at or d.created_at or now
        if entered.tzinfo is None:
            entered = entered.replace(tzinfo=timezone.utc)
        age_days = max(0, (now - entered).days)
        act = d.last_activity_at or d.created_at or now
        if act.tzinfo is None:
            act = act.replace(tzinfo=timezone.utc)
        recency_days = max(0, (now - act).days)
        health = max(15, min(100, 95 - recency_days * 4 - age_days * 2))
        comp = db.query(Company).filter(Company.id == d.company_id).first() if d.company_id else None
        if health < 70 or len(items) < 2:
            items.append({
                "id": f"deal-{d.id}",
                "category": "at_risk" if health < 65 else "followup",
                "title": d.title,
                "client": comp.name if comp else "Prospect",
                "client_id": d.company_id or 1,
                "meta": f"₹{d.value:,} · Stage: {d.stage.title()} ({age_days}d)",
                "health_score": health,
                "next_best_action": (
                    "Send Loom walkthrough & milestone split" if d.stage == "proposal"
                    else "Schedule scoping call & share Project Brief"
                ),
                "action_label": "Open Pipeline",
                "target_path": "/deals",
            })

    # 2. Due / overdue invoices
    invoices = db.query(Invoice).filter(Invoice.status.in_(["sent", "overdue"])).limit(4).all()
    for inv in invoices:
        comp = db.query(Company).filter(Company.id == inv.company_id).first()
        items.append({
            "id": f"inv-{inv.id}",
            "category": "invoice",
            "title": f"Invoice {inv.invoice_number} ({inv.status})",
            "client": comp.name if comp else "Client",
            "client_id": inv.company_id,
            "meta": f"₹{inv.total_amount:,}",
            "health_score": 55 if inv.status == "overdue" else 82,
            "next_best_action": "Send gentle payment reminder with NEFT/UPI details",
            "action_label": "View Finance",
            "target_path": "/finance",
        })

    # 3. Overdue / high-priority tasks
    tasks = db.query(Task).filter(Task.status != "done").order_by(Task.due_date.asc()).limit(4).all()
    for t in tasks:
        items.append({
            "id": f"task-{t.id}",
            "category": "overdue",
            "title": t.title,
            "client": f"Priority: {t.priority.title()}",
            "client_id": t.company_id or 1,
            "meta": t.due_date.strftime("%d %b") if t.due_date else "No due date",
            "next_best_action": "Complete or reassign task before daily standup",
            "action_label": "Open Tasks",
            "target_path": "/tasks",
        })

    # 4. New leads
    leads = db.query(Lead).filter(Lead.acquisition_stage == "new").order_by(Lead.created_at.desc()).limit(3).all()
    for l in leads:
        items.append({
            "id": f"lead-{l.id}",
            "category": "new_lead",
            "title": f"New lead: {l.business_name}",
            "client": l.source or "Inbound",
            "client_id": l.converted_company_id or 1,
            "meta": f"Score: {l.lead_score or 50} · ₹{(l.estimated_value or 0):,}",
            "health_score": l.lead_score or 75,
            "next_best_action": "Review score breakdown & send intro email",
            "action_label": "Open Leads",
            "target_path": "/leads",
        })

    return {
        "greeting_name": current_user.name.split(" ")[0],
        "items": items[:8],
        "summary": {
            "open_deals": db.query(Deal).filter(Deal.stage.notin_(["won", "lost"])).count(),
            "open_tasks": db.query(Task).filter(Task.status != "done").count(),
            "pending_invoices": db.query(Invoice).filter(Invoice.status.in_(["sent", "overdue"])).count(),
            "new_leads": db.query(Lead).filter(Lead.acquisition_stage == "new").count(),
        },
    }

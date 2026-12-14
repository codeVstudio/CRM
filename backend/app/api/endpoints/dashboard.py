from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from app.db.database import get_db
from app.db.models import User, Company, Project, AuditLog, Invoice, ProjectBrief
from app.api import deps

router = APIRouter()

@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    registered_users = db.query(User).count()
    active_clients = db.query(Company).filter(Company.status == "active").count()
    active_projects = db.query(Project).filter(Project.status.in_(["in_progress", "active"])).count()

    # Real action items
    actions_needed = []
    
    # 1. Overdue invoices
    overdue_invoices = db.query(Invoice).filter(Invoice.status == "overdue").limit(3).all()
    for inv in overdue_invoices:
        actions_needed.append({
            "id": f"inv-{inv.id}",
            "title": f"Invoice #{inv.invoice_number} overdue",
            "description": f"Payment is overdue.",
            "badgeText": "Overdue",
            "badgeVariant": "danger",
            "timeText": "Past due",
            "type": "invoice",
            "link": "/finance"
        })
        
    # 2. Submitted briefs awaiting approval
    pending_briefs = db.query(ProjectBrief).filter(ProjectBrief.status == "submitted").limit(3).all()
    for pb in pending_briefs:
        actions_needed.append({
            "id": f"brief-{pb.id}",
            "title": f"New project brief: {pb.title}",
            "description": "Awaiting review and approval.",
            "badgeText": "Review",
            "badgeVariant": "warning",
            "timeText": "Pending review",
            "type": "brief",
            "link": "/project-briefs"
        })
        
    # 3. Registered users awaiting activation
    pending_users = db.query(User).filter(User.status == "registered").limit(3).all()
    for u in pending_users:
        actions_needed.append({
            "id": f"user-{u.id}",
            "title": f"New user: {u.name}",
            "description": f"{u.email} registered and pending approval.",
            "badgeText": "New User",
            "badgeVariant": "primary",
            "timeText": "Pending approval",
            "type": "user",
            "link": "/users"
        })
        
    pending_actions = len(actions_needed)

    recent_activity = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(10).all()
    activity_list = []
    for log in recent_activity:
        user_name = "User"
        if log.user_id:
            u = db.query(User).filter(User.id == log.user_id).first()
            if u: user_name = u.name
        activity_list.append({
            "id": log.id,
            "user": user_name,
            "action": log.action,
            "resource_type": log.resource_type,
            "details": f"{log.resource_type} {log.action}",
            "created_at": log.created_at.isoformat()
        })

    # Real financial status
    paid_invoices_count = db.query(Invoice).filter(Invoice.status == "paid").count()
    total_invoiced_cents = db.query(func.sum(Invoice.total_amount)).scalar() or 0

    return {
        "registered_users": registered_users,
        "active_clients": active_clients,
        "active_projects": active_projects,
        "pending_actions": pending_actions,
        "actions_needed": actions_needed,
        "recent_activity": activity_list,
        "has_financial_data": paid_invoices_count > 0 or total_invoiced_cents > 0
    }

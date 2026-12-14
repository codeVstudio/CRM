from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime
from app.db.database import get_db
from app.db.models import User, Company, Project, ProjectBrief, Invoice, Payment, AuditLog, CompanySetting
from app.schemas.phase11 import (
    AuditLogResponse, AuditLogCreate,
    CompanySettingCreate, CompanySettingUpdate, CompanySettingResponse,
    AnalyticsResponse
)
from app.schemas.user import UserResponse
from app.api import deps

router = APIRouter()

# --- ANALYTICS ---
@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics(company_id: int = None, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_analytics)):
    if not current_user.is_admin:
        company_id = current_user.company_id
        if not company_id:
            return AnalyticsResponse(total_projects=0, total_briefs=0, total_invoices_paid=0, total_revenue_cents=0, active_users=0)
            
    # If company_id is provided, filter by it. Otherwise, global (admin only)
    if not current_user.is_admin and company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")

    q_proj = db.query(Project)
    q_brief = db.query(ProjectBrief)
    q_inv = db.query(Invoice).filter(Invoice.status == "paid")
    q_usr = db.query(User).filter(User.status == "active")

    if company_id:
        q_proj = q_proj.filter(Project.company_id == company_id)
        q_brief = q_brief.filter(ProjectBrief.company_id == company_id)
        q_inv = q_inv.filter(Invoice.company_id == company_id)
        q_usr = q_usr.filter(User.company_id == company_id)

    total_projects = q_proj.count()
    total_briefs = q_brief.count()
    total_invoices_paid = q_inv.count()
    total_revenue = db.query(func.sum(Invoice.total_amount)).filter(Invoice.status == "paid")
    if company_id:
        total_revenue = total_revenue.filter(Invoice.company_id == company_id)
    total_revenue_cents = total_revenue.scalar() or 0
    active_users = q_usr.count()

    return AnalyticsResponse(
        total_projects=total_projects,
        total_briefs=total_briefs,
        total_invoices_paid=total_invoices_paid,
        total_revenue_cents=total_revenue_cents,
        active_users=active_users
    )

# --- AUDIT LOGS ---
@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(company_id: int = None, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_audit)):
    if not current_user.is_admin:
        company_id = current_user.company_id
    elif company_id is None:
        return db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
        
    return db.query(AuditLog).filter(AuditLog.company_id == company_id).order_by(AuditLog.created_at.desc()).limit(50).all()

# --- SETTINGS ---
@router.get("/settings", response_model=List[CompanySettingResponse])
def get_settings(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_settings)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(CompanySetting).filter(CompanySetting.company_id == company_id).all()

@router.post("/settings", response_model=CompanySettingResponse)
def create_setting(setting_in: CompanySettingCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_settings)):
    if not current_user.is_admin and current_user.company_id != setting_in.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    existing = db.query(CompanySetting).filter(CompanySetting.company_id == setting_in.company_id, CompanySetting.key == setting_in.key).first()
    if existing:
        existing.value = setting_in.value
        db.commit()
        db.refresh(existing)
        return existing
        
    setting = CompanySetting(**setting_in.model_dump())
    db.add(setting)
    db.commit()
    db.refresh(setting)
    return setting

# --- TEAM ---
@router.get("/team", response_model=List[UserResponse])
def get_team(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_team)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(User).filter(User.company_id == company_id).all()

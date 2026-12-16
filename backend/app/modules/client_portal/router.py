from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Company, Project, Milestone, Invoice, FileItem, Message, Proposal, User
from app.api import deps

router = APIRouter()


@router.get("/overview")
def client_portal_overview(
    company_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    cid = current_user.company_id if not current_user.is_admin else (company_id or current_user.company_id)
    if not cid:
        first_comp = db.query(Company).first()
        cid = first_comp.id if first_comp else None
    if not cid:
        return {"company": None, "projects": [], "milestones": [], "invoices": [], "proposals": [], "files": [], "messages": []}

    return {
        "company": db.query(Company).filter(Company.id == cid).first(),
        "projects": db.query(Project).filter(Project.company_id == cid).all(),
        "milestones": db.query(Milestone).filter(Milestone.company_id == cid).all(),
        "invoices": db.query(Invoice).filter(Invoice.company_id == cid).all(),
        "proposals": db.query(Proposal).filter(Proposal.company_id == cid).all(),
        "files": db.query(FileItem).filter(FileItem.company_id == cid).all(),
        "messages": db.query(Message).filter(Message.company_id == cid).order_by(Message.created_at.desc()).limit(30).all(),
    }

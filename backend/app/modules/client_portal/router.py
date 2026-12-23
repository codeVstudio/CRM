from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Company, Project, Milestone, Invoice, FileItem, Message, Proposal, User
from app.api import deps
from app.shared.rbac import resolve_user_role

router = APIRouter()


@router.get("/overview")
def client_portal_overview(
    company_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    role = resolve_user_role(current_user)
    if role == "client":
        if company_id is not None and current_user.company_id != company_id:
            raise HTTPException(status_code=403, detail="Access restricted to your own company.")
        cid = current_user.company_id
    elif current_user.is_admin or role in ("pm", "sales", "finance"):
        cid = company_id or current_user.company_id
    else:
        raise HTTPException(status_code=403, detail="Not permitted to access client portal overview.")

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

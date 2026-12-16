from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, Lead, Company, Contact, Deal, Project, Invoice, Task, Proposal, ProjectBrief
from app.api import deps

router = APIRouter()


@router.get("")
def global_search(
    q: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    _: User = Depends(deps.get_current_active_user),
):
    term = f"%{q.strip()}%"
    results: list[dict] = []

    for l in db.query(Lead).filter(Lead.business_name.ilike(term)).limit(5).all():
        results.append({"type": "lead", "id": l.id, "title": l.business_name, "subtitle": l.acquisition_stage, "path": f"/leads?id={l.id}"})
    for c in db.query(Company).filter(Company.name.ilike(term)).limit(5).all():
        results.append({"type": "company", "id": c.id, "title": c.name, "subtitle": c.industry or "Client", "path": f"/clients/{c.id}/thread"})
    for ct in db.query(Contact).filter(Contact.name.ilike(term) | Contact.email.ilike(term)).limit(5).all():
        results.append({"type": "contact", "id": ct.id, "title": ct.name, "subtitle": ct.email, "path": f"/contacts?id={ct.id}"})
    for d in db.query(Deal).filter(Deal.title.ilike(term)).limit(5).all():
        results.append({"type": "deal", "id": d.id, "title": d.title, "subtitle": f"{d.stage} · ₹{d.value:,}", "path": f"/deals?id={d.id}"})
    for p in db.query(Project).filter(Project.name.ilike(term)).limit(5).all():
        results.append({"type": "project", "id": p.id, "title": p.name, "subtitle": p.status, "path": f"/projects/{p.id}"})
    for inv in db.query(Invoice).filter(Invoice.invoice_number.ilike(term)).limit(5).all():
        results.append({"type": "invoice", "id": inv.id, "title": inv.invoice_number, "subtitle": inv.status, "path": f"/finance?invoice={inv.id}"})
    for t in db.query(Task).filter(Task.title.ilike(term)).limit(5).all():
        results.append({"type": "task", "id": t.id, "title": t.title, "subtitle": t.status, "path": f"/tasks?id={t.id}"})
    for b in db.query(ProjectBrief).filter(ProjectBrief.title.ilike(term)).limit(5).all():
        results.append({"type": "brief", "id": b.id, "title": b.title, "subtitle": b.status, "path": "/project-briefs"})
    for pr in db.query(Proposal).filter(Proposal.title.ilike(term)).limit(5).all():
        results.append({"type": "proposal", "id": pr.id, "title": pr.title, "subtitle": pr.status, "path": "/proposals"})

    return {"query": q, "results": results}

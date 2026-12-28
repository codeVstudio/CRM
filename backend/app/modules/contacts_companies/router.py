from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, File
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Company, Contact, User
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.csv_utils import parse_csv_bytes, build_csv_string
from app.shared.rbac import require_permission, has_permission

router = APIRouter()


class CompanyPayload(BaseModel):
    name: str
    industry: Optional[str] = None
    website: Optional[str] = None
    contact_phone: Optional[str] = None
    gstin: Optional[str] = None
    segment: Optional[str] = None
    tags: list[str] = []
    custom_fields: dict[str, Any] = {}


class ContactPayload(BaseModel):
    company_id: Optional[int] = None
    name: str
    email: EmailStr
    phone: Optional[str] = None
    title: Optional[str] = None
    is_primary: bool = False
    tags: list[str] = []
    segment: Optional[str] = None
    custom_fields: dict[str, Any] = {}


class BulkContactAction(BaseModel):
    ids: list[int]
    action: str  # add_tag, set_segment, delete
    value: Optional[str] = None


@router.get("/companies")
def list_companies(
    segment: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("companies.view")),
):
    q = db.query(Company)
    if segment:
        q = q.filter(Company.segment == segment)
    return q.order_by(Company.id.desc()).all()


@router.post("/companies")
def create_company(
    payload: CompanyPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("companies.create")),
):
    c = Company(**payload.model_dump())
    db.add(c)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="company", entity_id=c.id, company_id=c.id)
    db.commit()
    db.refresh(c)
    return c


@router.patch("/companies/{company_id}")
def update_company(
    company_id: int,
    payload: CompanyPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("companies.edit")),
):
    c = db.query(Company).filter(Company.id == company_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Company not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(c, k, v)
    record_audit_log(db, actor_id=user.id, action="update", entity_type="company", entity_id=c.id, company_id=c.id)
    db.commit()
    db.refresh(c)
    return c


@router.get("/contacts")
def list_contacts(
    company_id: Optional[int] = None,
    segment: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("contacts.view")),
):
    q = db.query(Contact)
    if company_id:
        q = q.filter(Contact.company_id == company_id)
    if segment:
        q = q.filter(Contact.segment == segment)
    return q.order_by(Contact.created_at.desc()).all()


@router.post("/contacts")
def create_contact(
    payload: ContactPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("contacts.create")),
):
    ct = Contact(**payload.model_dump())
    db.add(ct)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="contact", entity_id=ct.id, company_id=ct.company_id)
    db.commit()
    db.refresh(ct)
    return ct


@router.patch("/contacts/{contact_id}")
def update_contact(
    contact_id: int,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("contacts.edit")),
):
    ct = db.query(Contact).filter(Contact.id == contact_id).first()
    if not ct:
        raise HTTPException(status_code=404, detail="Contact not found")
    for k in ["name", "email", "phone", "title", "is_primary", "tags", "segment", "custom_fields", "company_id"]:
        if k in payload:
            setattr(ct, k, payload[k])
    record_audit_log(db, actor_id=user.id, action="update", entity_type="contact", entity_id=ct.id)
    db.commit()
    db.refresh(ct)
    return ct


@router.post("/contacts/bulk")
def bulk_contacts(
    payload: BulkContactAction,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    needed = "contacts.delete" if payload.action == "delete" else "contacts.edit"
    if not has_permission(db, user, needed):
        raise HTTPException(status_code=403, detail=f"Missing required permission: '{needed}'.")
    rows = db.query(Contact).filter(Contact.id.in_(payload.ids)).all()
    if payload.action == "delete":
        for r in rows:
            db.delete(r)
    elif payload.action == "set_segment" and payload.value:
        for r in rows:
            r.segment = payload.value
    elif payload.action == "add_tag" and payload.value:
        for r in rows:
            tags = list(r.tags or [])
            if payload.value not in tags:
                tags.append(payload.value)
            r.tags = tags
    record_audit_log(db, actor_id=user.id, action=f"bulk_{payload.action}", entity_type="contact", details={"count": len(rows)})
    db.commit()
    return {"updated": len(rows)}


@router.post("/contacts/import-csv")
async def import_contacts_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("contacts.import")),
):
    content = await file.read()
    rows = parse_csv_bytes(content)
    created = 0
    for row in rows:
        email = row.get("email") or row.get("Email")
        name = row.get("name") or row.get("Name") or email
        if not email:
            continue
        db.add(
            Contact(
                name=name or "Contact",
                email=email.lower(),
                phone=row.get("phone") or row.get("Phone"),
                title=row.get("title") or row.get("Title"),
                segment=row.get("segment") or "imported",
                tags=["csv-import"],
            )
        )
        created += 1
    record_audit_log(db, actor_id=user.id, action="import_csv", entity_type="contact", details={"created": created})
    db.commit()
    return {"imported": created}


@router.get("/contacts/export-csv")
def export_contacts_csv(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("contacts.export")),
):
    contacts = db.query(Contact).all()
    csv_text = build_csv_string(
        ["id", "name", "email", "phone", "title", "segment", "company_id"],
        [
            {
                "id": c.id,
                "name": c.name,
                "email": c.email,
                "phone": c.phone or "",
                "title": c.title or "",
                "segment": c.segment or "",
                "company_id": c.company_id or "",
            }
            for c in contacts
        ],
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=codevstudio-contacts.csv"},
    )

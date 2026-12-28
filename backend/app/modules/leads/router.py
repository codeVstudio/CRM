from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Lead, Company, Contact, Deal, Activity, User
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.rbac import require_module_write, resolve_user_role, has_permission
from app.modules.leads.service import compute_lead_score, pick_round_robin_owner, find_duplicate_lead

router = APIRouter()


class LeadCreatePayload(BaseModel):
    business_name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    website_url: Optional[str] = None
    industry: Optional[str] = None
    source: Optional[str] = "website"
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    estimated_value: int = 250000
    notes: Optional[str] = None
    auto_assign: bool = True
    allow_duplicate: bool = False
    website_honeypot: Optional[str] = None
    custom_fields: dict[str, Any] = {}


class LeadMergePayload(BaseModel):
    primary_id: int
    duplicate_id: int


def _serialize_lead(l: Lead, db: Session) -> dict:
    owner = db.query(User).filter(User.id == l.assigned_to).first() if l.assigned_to else None
    return {
        "id": l.id,
        "company_name": l.business_name,
        "contact_name": l.contact_name,
        "email": l.email,
        "phone": l.phone,
        "website": l.website_url,
        "industry": l.industry,
        "source": l.source,
        "utm_source": l.utm_source,
        "utm_medium": l.utm_medium,
        "utm_campaign": l.utm_campaign,
        "status": l.acquisition_stage,
        "score": l.lead_score or 50,
        "score_breakdown": l.score_breakdown or [],
        "estimated_value": l.estimated_value or 0,
        "owner_id": l.assigned_to,
        "owner_name": owner.name if owner else None,
        "converted_company_id": l.converted_company_id,
        "converted_deal_id": l.converted_deal_id,
        "notes": l.notes,
        "created_at": l.created_at,
    }


@router.get("")
def list_leads(
    stage: Optional[str] = None,
    source: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    if resolve_user_role(current_user) != "super_admin" and not has_permission(db, current_user, "leads.view"):
        raise HTTPException(status_code=403, detail="Missing required permission: 'leads.view'.")
    q = db.query(Lead)
    if stage:
        q = q.filter(Lead.acquisition_stage == stage)
    if source:
        q = q.filter(Lead.source == source)
    rows = q.order_by(Lead.created_at.desc()).all()
    return [_serialize_lead(l, db) for l in rows]


@router.post("")
def create_lead(
    payload: LeadCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_module_write("leads")),
):
    if not payload.allow_duplicate:
        dup = find_duplicate_lead(db, payload.email, payload.website_url, payload.business_name)
        if dup:
            raise HTTPException(
                status_code=409,
                detail=f"Potential duplicate lead found (ID #{dup.id}: {dup.business_name})",
            )

    owner_id = pick_round_robin_owner(db) if payload.auto_assign else current_user.id
    lead = Lead(
        business_name=payload.business_name,
        contact_name=payload.contact_name,
        email=payload.email.lower() if payload.email else None,
        phone=payload.phone,
        website_url=payload.website_url,
        industry=payload.industry,
        source=payload.source,
        utm_source=payload.utm_source,
        utm_medium=payload.utm_medium,
        utm_campaign=payload.utm_campaign,
        estimated_value=payload.estimated_value,
        notes=payload.notes,
        assigned_to=owner_id,
        custom_fields=payload.custom_fields,
    )
    score, breakdown = compute_lead_score(db, lead)
    lead.lead_score = score
    lead.score_breakdown = breakdown
    db.add(lead)
    db.commit()
    db.refresh(lead)
    record_audit_log(db, actor_id=current_user.id, action="create", entity_type="lead", entity_id=lead.id)
    db.commit()
    return _serialize_lead(lead, db)


@router.post("/public-capture")
def public_lead_capture(payload: LeadCreatePayload, db: Session = Depends(get_db)):
    if payload.website_honeypot and payload.website_honeypot.strip():
        raise HTTPException(status_code=400, detail="Spam submission rejected.")
    owner_id = pick_round_robin_owner(db)
    lead = Lead(
        business_name=payload.business_name,
        contact_name=payload.contact_name,
        email=payload.email.lower() if payload.email else None,
        phone=payload.phone,
        website_url=None if find_duplicate_lead(db, None, payload.website_url, None) else payload.website_url,
        industry=payload.industry,
        source=payload.source or "public_form",
        utm_source=payload.utm_source,
        utm_medium=payload.utm_medium,
        utm_campaign=payload.utm_campaign,
        estimated_value=payload.estimated_value,
        notes=payload.notes,
        assigned_to=owner_id,
        acquisition_stage="new",
    )
    score, breakdown = compute_lead_score(db, lead)
    lead.lead_score = score
    lead.score_breakdown = breakdown
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return {"captured": True, "lead_id": lead.id, "score": lead.lead_score}


@router.get("/duplicates")
def detect_duplicates(
    db: Session = Depends(get_db),
    _: User = Depends(deps.get_current_active_user),
):
    leads = db.query(Lead).order_by(Lead.id.asc()).all()
    seen_emails: dict[str, Lead] = {}
    seen_names: dict[str, Lead] = {}
    pairs: list[dict] = []
    for l in leads:
        em = (l.email or "").lower().strip()
        nm = l.business_name.lower().strip()
        if em and em in seen_emails:
            pairs.append({"reason": "matching_email", "primary": _serialize_lead(seen_emails[em], db), "duplicate": _serialize_lead(l, db)})
        elif nm in seen_names:
            pairs.append({"reason": "matching_name", "primary": _serialize_lead(seen_names[nm], db), "duplicate": _serialize_lead(l, db)})
        else:
            if em:
                seen_emails[em] = l
            seen_names[nm] = l
    return pairs


@router.post("/merge")
def merge_leads(
    payload: LeadMergePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_module_write("leads")),
):
    primary = db.query(Lead).filter(Lead.id == payload.primary_id).first()
    dup = db.query(Lead).filter(Lead.id == payload.duplicate_id).first()
    if not primary or not dup or primary.id == dup.id:
        raise HTTPException(status_code=404, detail="Invalid leads for merge")
    primary.email = primary.email or dup.email
    primary.phone = primary.phone or dup.phone
    primary.contact_name = primary.contact_name or dup.contact_name
    primary.estimated_value = max(primary.estimated_value or 0, dup.estimated_value or 0)
    if dup.notes:
        primary.notes = f"{primary.notes or ''}\n[Merged #{dup.id}]: {dup.notes}".strip()
    db.delete(dup)
    record_audit_log(db, actor_id=current_user.id, action="merge", entity_type="lead", entity_id=primary.id, details={"merged_id": payload.duplicate_id})
    db.commit()
    return _serialize_lead(primary, db)


@router.post("/{lead_id}/convert")
def convert_lead_to_client_and_deal(
    lead_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_module_write("leads")),
):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if lead.acquisition_stage == "converted" and lead.converted_company_id and lead.converted_deal_id:
        return {
            "lead_id": lead.id,
            "company_id": lead.converted_company_id,
            "contact_id": None,
            "deal_id": lead.converted_deal_id,
            "already_converted": True,
        }

    company = db.query(Company).filter(Company.name.ilike(lead.business_name)).first()
    if not company:
        company = Company(
            name=lead.business_name,
            website=lead.website_url,
            industry=lead.industry,
            contact_name=lead.contact_name,
            contact_email=lead.email,
            contact_phone=lead.phone,
            status="active",
        )
        db.add(company)
        db.flush()

    contact = None
    if lead.email or lead.contact_name:
        contact = Contact(
            company_id=company.id,
            name=lead.contact_name or lead.business_name,
            email=lead.email or f"contact+{company.id}@example.com",
            phone=lead.phone,
            is_primary=True,
            tags=["converted-lead"],
        )
        db.add(contact)
        db.flush()

    deal = Deal(
        title=f"{company.name} — Software Build",
        company_id=company.id,
        contact_id=contact.id if contact else None,
        owner_id=lead.assigned_to or current_user.id,
        stage="discovery",
        value=lead.estimated_value or 250000,
        currency="INR",
        probability=25,
    )
    db.add(deal)
    db.flush()

    lead.acquisition_stage = "converted"
    lead.converted_company_id = company.id
    lead.converted_deal_id = deal.id

    db.add(
        Activity(
            entity_type="company",
            entity_id=company.id,
            company_id=company.id,
            activity_type="system",
            subject=f"Lead #{lead.id} converted to Client & Deal",
            body=f"Source: {lead.source or 'direct'} · Score: {lead.lead_score or 50}",
            actor_id=current_user.id,
        )
    )
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="convert",
        entity_type="lead",
        entity_id=lead.id,
        company_id=company.id,
        details={"deal_id": deal.id},
    )
    db.commit()
    return {
        "lead_id": lead.id,
        "company_id": company.id,
        "contact_id": contact.id if contact else None,
        "deal_id": deal.id,
    }

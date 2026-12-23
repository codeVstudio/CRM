from typing import Optional
from sqlalchemy.orm import Session
from app.db.models import Lead, LeadScoringRule, User


def compute_lead_score(db: Session, lead: Lead) -> tuple[int, list[dict]]:
    rules = db.query(LeadScoringRule).filter(LeadScoringRule.is_active == True).all()
    if not rules:
        base = 40
        breakdown = []
        if lead.website_url:
            base += 20
            breakdown.append({"rule": "Has website", "points": 20, "matched": True})
        if lead.email:
            base += 20
            breakdown.append({"rule": "Has direct email", "points": 20, "matched": True})
        if (lead.estimated_value or 0) >= 200000:
            base += 20
            breakdown.append({"rule": "Value >= ₹2,00,000", "points": 20, "matched": True})
        return min(100, base), breakdown

    total = 20
    breakdown: list[dict] = []
    for r in rules:
        val = getattr(lead, r.field, None)
        matched = False
        if r.operator == "exists":
            matched = bool(val)
        elif r.operator == "contains" and val and r.value:
            matched = r.value.lower() in str(val).lower()
        elif r.operator == "gte" and val is not None and r.value:
            try:
                matched = float(val) >= float(r.value)
            except (ValueError, TypeError):
                matched = False
        if matched:
            total += r.points
        breakdown.append({"rule": r.name, "points": r.points, "matched": matched})
    return min(100, max(0, total)), breakdown


def pick_round_robin_owner(db: Session) -> Optional[int]:
    reps = (
        db.query(User)
        .filter(User.role.in_(["super_admin", "admin"]), User.status == "active")
        .order_by(User.id.asc())
        .all()
    )
    if not reps:
        return None
    # Assign to the rep with fewest leads for balanced round-robin
    counts = [(db.query(Lead).filter(Lead.assigned_to == u.id).count(), u.id) for u in reps]
    counts.sort(key=lambda pair: (pair[0], pair[1]))
    return counts[0][1]


def find_duplicate_lead(db: Session, email: Optional[str], website_url: Optional[str], business_name: Optional[str]) -> Optional[Lead]:
    if email:
        dup = db.query(Lead).filter(Lead.email == email.lower()).first()
        if dup:
            return dup
    if website_url:
        dup = db.query(Lead).filter(Lead.website_url == website_url).first()
        if dup:
            return dup
    if business_name:
        dup = db.query(Lead).filter(Lead.business_name.ilike(business_name.strip())).first()
        if dup:
            return dup
    return None

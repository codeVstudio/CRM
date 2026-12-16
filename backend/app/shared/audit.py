from typing import Any, Optional
from sqlalchemy.orm import Session
from app.db.models import AuditLog


def record_audit_log(
    db: Session,
    *,
    actor_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[int] = None,
    company_id: Optional[int] = None,
    details: Optional[dict[str, Any]] = None,
) -> Optional[AuditLog]:
    if actor_id is None:
        return None
    log = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        company_id=company_id,
        details=details or {},
    )
    db.add(log)
    return log

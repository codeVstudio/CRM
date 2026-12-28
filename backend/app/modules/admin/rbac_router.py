import re
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    User,
    Role,
    Permission,
    RolePermission,
    UserModuleAccess,
    UserPermissionOverride,
)
from app.shared.rbac_catalog import get_catalog_payload, ensure_rbac_seeded, ALL_MODULE_KEYS
from app.shared.rbac import (
    require_admin_or_super_admin,
    require_super_admin,
    resolve_user_role,
    compute_effective_access,
    assert_can_manage_user,
    assert_can_delegate_permissions,
)
from app.shared.audit import record_audit_log

router = APIRouter()


class RoleCreatePayload(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    slug: Optional[str] = None
    description: Optional[str] = None
    hierarchy_level: int = Field(default=20, ge=1, le=90)
    permissions: List[str] = Field(default_factory=list)


class RoleUpdatePayload(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=64)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    permissions: Optional[List[str]] = None


class UserPermissionsUpdatePayload(BaseModel):
    module_access: Dict[str, bool] = Field(default_factory=dict)
    permission_overrides: Dict[str, str] = Field(default_factory=dict)  # key -> "allow" | "deny"


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.strip().lower()).strip("_")


@router.get("/catalog")
def get_rbac_catalog(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_super_admin),
):
    ensure_rbac_seeded(db)
    return {"modules": get_catalog_payload()}


@router.get("/roles")
def list_roles(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_super_admin),
):
    ensure_rbac_seeded(db)
    actor_role = resolve_user_role(current_user)
    roles = db.query(Role).order_by(Role.hierarchy_level.desc(), Role.name.asc()).all()
    out = []
    for r in roles:
        if actor_role != "super_admin" and r.slug == "super_admin":
            continue
        perm_keys = [
            pk
            for (pk,) in (
                db.query(Permission.key)
                .join(RolePermission, RolePermission.permission_id == Permission.id)
                .filter(RolePermission.role_id == r.id)
                .all()
            )
        ]
        user_count = db.query(User).filter(User.role_id == r.id).count()
        out.append(
            {
                "id": r.id,
                "slug": r.slug,
                "name": r.name,
                "description": r.description,
                "is_system": r.is_system,
                "is_active": r.is_active,
                "hierarchy_level": r.hierarchy_level,
                "permissions": sorted(perm_keys),
                "user_count": user_count,
            }
        )
    return out


@router.post("/roles", status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleCreatePayload,
    db: Session = Depends(get_db),
    actor: User = Depends(require_super_admin),
):
    ensure_rbac_seeded(db)
    slug = _slugify(payload.slug or payload.name)
    if not slug or db.query(Role).filter(Role.slug == slug).first():
        raise HTTPException(status_code=400, detail="A role with this identifier already exists.")

    valid_perms = {p.key: p for p in db.query(Permission).all()}
    unknown = [k for k in payload.permissions if k not in valid_perms]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unknown permissions: {', '.join(unknown[:5])}")

    role = Role(
        slug=slug,
        name=payload.name.strip(),
        description=payload.description,
        is_system=False,
        is_active=True,
        hierarchy_level=min(payload.hierarchy_level, 90),
    )
    db.add(role)
    db.flush()
    for pk in set(payload.permissions):
        db.add(RolePermission(role_id=role.id, permission_id=valid_perms[pk].id))

    record_audit_log(
        db,
        actor_id=actor.id,
        action="create_role",
        entity_type="role",
        entity_id=role.id,
        details={"slug": role.slug, "permission_count": len(set(payload.permissions))},
    )
    db.commit()
    db.refresh(role)
    return {
        "id": role.id,
        "slug": role.slug,
        "name": role.name,
        "description": role.description,
        "is_system": role.is_system,
        "is_active": role.is_active,
        "hierarchy_level": role.hierarchy_level,
        "permissions": sorted(set(payload.permissions)),
    }


@router.patch("/roles/{role_id}")
def update_role(
    role_id: int,
    payload: RoleUpdatePayload,
    db: Session = Depends(get_db),
    actor: User = Depends(require_super_admin),
):
    ensure_rbac_seeded(db)
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.slug == "super_admin" and payload.permissions is not None:
        raise HTTPException(status_code=403, detail="Super Admin permissions cannot be restricted.")

    if payload.name is not None:
        role.name = payload.name.strip()
    if payload.description is not None:
        role.description = payload.description
    if payload.is_active is not None and not role.is_system:
        role.is_active = payload.is_active

    if payload.permissions is not None:
        valid_perms = {p.key: p for p in db.query(Permission).all()}
        unknown = [k for k in payload.permissions if k not in valid_perms]
        if unknown:
            raise HTTPException(status_code=400, detail=f"Unknown permissions: {', '.join(unknown[:5])}")
        db.query(RolePermission).filter(RolePermission.role_id == role.id).delete()
        for pk in set(payload.permissions):
            db.add(RolePermission(role_id=role.id, permission_id=valid_perms[pk].id))
        # Bump permissions_version for users holding this role
        for u in db.query(User).filter(User.role_id == role.id).all():
            u.permissions_version = (u.permissions_version or 1) + 1

    record_audit_log(
        db,
        actor_id=actor.id,
        action="update_role_definition",
        entity_type="role",
        entity_id=role.id,
        details={"slug": role.slug, "updated_permissions": payload.permissions is not None},
    )
    db.commit()
    return {"updated": True, "id": role.id, "slug": role.slug, "name": role.name}


@router.get("/users/{user_id}/permissions")
def get_user_permissions(
    user_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_admin_or_super_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if resolve_user_role(actor) != "super_admin" and resolve_user_role(user) == "super_admin":
        raise HTTPException(status_code=403, detail="Admin cannot inspect Super Admin permission overrides.")
    access = compute_effective_access(db, user)
    return {
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "permissions_version": user.permissions_version or 1,
        **access,
    }


@router.put("/users/{user_id}/permissions")
def update_user_permissions(
    user_id: int,
    payload: UserPermissionsUpdatePayload,
    db: Session = Depends(get_db),
    actor: User = Depends(require_admin_or_super_admin),
):
    ensure_rbac_seeded(db)
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    if actor.id == target.id:
        raise HTTPException(status_code=403, detail="You cannot modify your own permissions.")
    assert_can_manage_user(actor, target)

    valid_modules = set(ALL_MODULE_KEYS)
    bad_modules = [m for m in payload.module_access.keys() if m not in valid_modules]
    if bad_modules:
        raise HTTPException(status_code=400, detail=f"Invalid module keys: {', '.join(bad_modules[:5])}")

    valid_perms = {p.key: p for p in db.query(Permission).all()}
    bad_perms = [k for k in payload.permission_overrides.keys() if k not in valid_perms]
    if bad_perms:
        raise HTTPException(status_code=400, detail=f"Invalid permission keys: {', '.join(bad_perms[:5])}")

    for k, eff in payload.permission_overrides.items():
        if eff not in ("allow", "deny"):
            raise HTTPException(status_code=400, detail=f"Invalid effect '{eff}' for permission '{k}'.")

    granted_keys = [k for k, eff in payload.permission_overrides.items() if eff == "allow"]
    assert_can_delegate_permissions(db, actor, granted_keys)

    # Atomically replace user module access and permission overrides
    db.query(UserModuleAccess).filter(UserModuleAccess.user_id == target.id).delete()
    for mk, enabled in payload.module_access.items():
        db.add(UserModuleAccess(user_id=target.id, module_key=mk, enabled=bool(enabled)))

    db.query(UserPermissionOverride).filter(UserPermissionOverride.user_id == target.id).delete()
    for pk, eff in payload.permission_overrides.items():
        db.add(UserPermissionOverride(user_id=target.id, permission_id=valid_perms[pk].id, effect=eff))

    target.permissions_version = (target.permissions_version or 1) + 1
    db.add(target)

    record_audit_log(
        db,
        actor_id=actor.id,
        action="update_user_permissions",
        entity_type="user",
        entity_id=target.id,
        details={
            "enabled_modules": sorted([m for m, e in payload.module_access.items() if e]),
            "disabled_modules": sorted([m for m, e in payload.module_access.items() if not e]),
            "allow_count": len([e for e in payload.permission_overrides.values() if e == "allow"]),
            "deny_count": len([e for e in payload.permission_overrides.values() if e == "deny"]),
            "permissions_version": target.permissions_version,
        },
    )
    db.commit()

    return {
        "user_id": target.id,
        "permissions_version": target.permissions_version,
        **compute_effective_access(db, target),
    }

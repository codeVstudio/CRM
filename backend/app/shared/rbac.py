from typing import Any, Iterable, Optional
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api import deps
from app.db.database import get_db
from app.db.models import User, HrProfile, Role, Permission, RolePermission, UserModuleAccess, UserPermissionOverride
from app.shared.rbac_catalog import (
    ALL_MODULE_KEYS,
    ALL_PERMISSION_KEYS,
    ensure_rbac_seeded,
)

# Legacy 3-level set preserved for GET /api/v1/admin/permissions contract compatibility.
VALID_ROLES = {"super_admin", "hr", "user"}

PROTECTED_SUPER_ADMIN_EMAILS = frozenset({
    "mohamedaffan.ms@codevstudio.in",
    "mirzakareembaig.f@codevstudio.in",
})

ROLE_MATRIX: dict[str, dict[str, list[str]]] = {
    "super_admin": {
        "modules": ["*"],
        "write": ["*"],
        "hidden_fields": [],
    },
    "hr": {
        "modules": [
            "home", "daily-logs", "projects", "tasks", "activities", "calendar", "timesheets",
            "messages", "files", "notifications", "search",
            "hr-dashboard", "hr-recruitment", "hr-employees", "hr-interns",
            "hr-onboarding", "hr-attendance", "hr-leave", "hr-performance",
            "hr-progress", "hr-reports",
        ],
        "write": [
            "daily-logs", "tasks", "activities", "messages", "files", "timesheets", "hr_users",
            "hr-dashboard", "hr-recruitment", "hr-employees", "hr-interns",
            "hr-onboarding", "hr-attendance", "hr-leave", "hr-performance",
            "hr-progress", "hr-reports",
        ],
        "hidden_fields": [
            "tax_id", "bank_account", "internal_cost", "margin",
            "expenses", "value", "subtotal", "tax_amount", "total_amount",
        ],
    },
    "user": {
        "modules": [
            "home", "daily-logs", "projects", "tasks", "activities", "calendar", "timesheets",
            "messages", "files", "notifications", "search",
        ],
        "write": ["daily-logs", "tasks", "activities", "messages", "files", "timesheets"],
        "hidden_fields": [
            "internal_cost", "margin", "expenses", "value",
            "subtotal", "tax_amount", "total_amount", "tax_id",
            "bank_account", "hourly_rate",
        ],
    },
}

_HR_ROLE_SLUGS = {"hr", "hr_manager", "hr_executive"}


def is_protected_super_admin(user: User) -> bool:
    return (user.email or "").strip().lower() in PROTECTED_SUPER_ADMIN_EMAILS


def resolve_role_slug(user: User) -> str:
    if is_protected_super_admin(user):
        return "super_admin"
    slug = (getattr(user, "role", None) or "").strip().lower()
    if user.is_admin and slug != "admin":
        return "super_admin"
    return slug or "user"


def resolve_user_role(user: User) -> str:
    """Coarse tier resolution kept backward-compatible with existing tests/guards."""
    slug = resolve_role_slug(user)
    if slug == "super_admin":
        return "super_admin"
    if slug == "admin":
        return "admin"
    if slug in _HR_ROLE_SLUGS:
        return "hr"
    return "user"


def get_user_role_obj(db: Session, user: User) -> Role:
    roles_by_slug = ensure_rbac_seeded(db)
    if is_protected_super_admin(user):
        return roles_by_slug["super_admin"]
    if getattr(user, "role_id", None):
        r = db.query(Role).filter(Role.id == user.role_id).first()
        if r:
            return r
    slug = resolve_role_slug(user)
    return roles_by_slug.get(slug) or roles_by_slug["user"]


def compute_effective_access(db: Session, user: User) -> dict[str, Any]:
    role = get_user_role_obj(db, user)
    slug = resolve_role_slug(user) if is_protected_super_admin(user) else role.slug

    explicit_modules = {
        row.module_key: bool(row.enabled)
        for row in db.query(UserModuleAccess).filter(UserModuleAccess.user_id == user.id).all()
    }
    override_rows = (
        db.query(UserPermissionOverride, Permission.key)
        .join(Permission, Permission.id == UserPermissionOverride.permission_id)
        .filter(UserPermissionOverride.user_id == user.id)
        .all()
    )
    explicit_overrides = {pkey: row.effect for row, pkey in override_rows}

    if is_protected_super_admin(user) or slug == "super_admin":
        return {
            "role_id": role.id,
            "role_slug": "super_admin",
            "role_name": role.name or "Super Admin",
            "hierarchy_level": 100,
            "role_permissions": sorted(ALL_PERMISSION_KEYS),
            "explicit_modules": explicit_modules,
            "explicit_overrides": explicit_overrides,
            "effective_modules": sorted(ALL_MODULE_KEYS),
            "effective_permissions": ["*"],
            "has_explicit_config": bool(explicit_modules or explicit_overrides),
        }

    role_perm_keys = {
        pkey
        for (pkey,) in (
            db.query(Permission.key)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .filter(RolePermission.role_id == role.id)
            .all()
        )
    }

    effective_perms = set(role_perm_keys)
    for pkey, effect in explicit_overrides.items():
        if effect == "allow":
            effective_perms.add(pkey)
        elif effect == "deny":
            effective_perms.discard(pkey)

    # Enforce explicit module disables server-side: disabling a module strips all its permissions.
    disabled_modules = {mk for mk, enabled in explicit_modules.items() if not enabled}
    if disabled_modules:
        effective_perms = {
            pk for pk in effective_perms if pk.split(".", 1)[0] not in disabled_modules
        }

    effective_modules = {pk.split(".", 1)[0] for pk in effective_perms}
    for mk, enabled in explicit_modules.items():
        if enabled:
            effective_modules.add(mk)
        else:
            effective_modules.discard(mk)

    return {
        "role_id": role.id,
        "role_slug": role.slug,
        "role_name": role.name,
        "hierarchy_level": role.hierarchy_level,
        "role_permissions": sorted(role_perm_keys),
        "explicit_modules": explicit_modules,
        "explicit_overrides": explicit_overrides,
        "effective_modules": sorted(effective_modules),
        "effective_permissions": sorted(effective_perms),
        "has_explicit_config": bool(explicit_modules or explicit_overrides),
    }


def serialize_user(db: Session, user: User) -> dict[str, Any]:
    access = compute_effective_access(db, user)
    designation = (getattr(user, "designation", None) or "").strip() or None
    department = (getattr(user, "department", None) or "").strip() or None
    hr_prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    person_type = (hr_prof.person_type or "").strip().lower() or None if hr_prof else None
    if hr_prof:
        if not designation:
            designation = (
                (hr_prof.designation or "").strip()
                or (hr_prof.person_type.strip().title() if hr_prof.person_type else None)
            )
        if not department and hr_prof.department:
            department = hr_prof.department.strip()
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "status": user.status,
        "is_admin": user.is_admin,
        "role": user.role,
        "role_id": access["role_id"],
        "role_name": access["role_name"],
        "display_role": designation or access["role_name"],
        "person_type": person_type,
        "designation": designation,
        "department": department,
        "hierarchy_level": access["hierarchy_level"],
        "permissions_version": getattr(user, "permissions_version", 1) or 1,
        "modules": list(user.modules or []),
        "effective_modules": access["effective_modules"],
        "effective_permissions": access["effective_permissions"],
        "company_id": user.company_id,
        "phone": user.phone,
        "capacity_hours_per_week": user.capacity_hours_per_week,
        "hourly_rate": user.hourly_rate,
        "two_factor_enabled": bool(user.two_factor_enabled),
        "created_at": user.created_at,
    }


def has_permission(db: Session, user: User, perm_key: str) -> bool:
    access = compute_effective_access(db, user)
    perms = access["effective_permissions"]
    return "*" in perms or perm_key in perms


def require_roles(allowed_roles: Iterable[str]):
    allowed = set(allowed_roles)

    def _checker(current_user: User = Depends(deps.get_current_active_user)) -> User:
        role = resolve_user_role(current_user)
        if role == "super_admin" or role in allowed:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{role}' does not have enough privileges for this action.",
        )

    return _checker


require_super_admin = require_roles(["super_admin"])
require_admin_or_super_admin = require_roles(["super_admin", "admin"])
require_hr_or_super_admin = require_roles(["super_admin", "admin", "hr"])


def require_permission(perm_key: str):
    def _checker(
        db: Session = Depends(get_db),
        current_user: User = Depends(deps.get_current_active_user),
    ) -> User:
        if has_permission(db, current_user, perm_key):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing required permission: '{perm_key}'.",
        )

    return _checker


def require_any_permission(perm_keys: Iterable[str]):
    keys = list(perm_keys)

    def _checker(
        db: Session = Depends(get_db),
        current_user: User = Depends(deps.get_current_active_user),
    ) -> User:
        access = compute_effective_access(db, current_user)
        perms = set(access["effective_permissions"])
        if "*" in perms or any(k in perms for k in keys):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing required permission (one of: {', '.join(keys)}).",
        )

    return _checker


def require_module_access(module_key: str):
    def _checker(
        db: Session = Depends(get_db),
        current_user: User = Depends(deps.get_current_active_user),
    ) -> User:
        access = compute_effective_access(db, current_user)
        if "*" in access["effective_permissions"] or module_key in access["effective_modules"]:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access to module '{module_key}' is not granted.",
        )

    return _checker


def require_module_write(module_name: str):
    def _checker(
        db: Session = Depends(get_db),
        current_user: User = Depends(deps.get_current_active_user),
    ) -> User:
        role = resolve_user_role(current_user)
        if role == "super_admin":
            return current_user
        access = compute_effective_access(db, current_user)
        perms = set(access["effective_permissions"])
        if "*" in perms:
            return current_user
        # Check granular DB permissions first when any write action exists on that module
        write_keys = {f"{module_name}.create", f"{module_name}.edit", f"{module_name}.delete"}
        if any(k in perms for k in write_keys):
            return current_user
        if access["has_explicit_config"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You have read-only or no write access to '{module_name}'.",
            )
        legacy_perms = ROLE_MATRIX.get(role, ROLE_MATRIX["user"])
        if "*" in legacy_perms["write"] or module_name in legacy_perms["write"]:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{role}' has read-only or no write access to '{module_name}'.",
        )

    return _checker


def assert_can_manage_user(
    actor: User,
    target: User,
    *,
    new_role: Optional[str] = None,
    new_status: Optional[str] = None,
    new_is_admin: Optional[bool] = None,
    deleting: bool = False,
) -> None:
    actor_role = resolve_user_role(actor)
    target_role = resolve_user_role(target)

    if actor_role == "user":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Users cannot manage other accounts or change roles.",
        )

    # Protect the two designated Super Admin accounts from demotion, deactivation, or deletion
    if is_protected_super_admin(target):
        if deleting:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Protected Super Admin account cannot be deleted or deactivated.",
            )
        if new_role is not None and new_role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Protected Super Admin account cannot be demoted.",
            )
        if new_is_admin is False:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Protected Super Admin account cannot lose admin privileges.",
            )
        if new_status in {"suspended", "deactivated"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Protected Super Admin account cannot be suspended or deactivated.",
            )
        if actor.id != target.id and actor_role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only a Super Admin can update a Super Admin account.",
            )

    # Prevent any user from changing their own role or privileges
    if actor.id == target.id:
        if new_role is not None and new_role != target_role and new_role != resolve_role_slug(target):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot change your own role.",
            )
        if new_is_admin is not None and bool(new_is_admin) != bool(target.is_admin):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot change your own admin privileges.",
            )
        if deleting or new_status in {"suspended", "deactivated"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot deactivate or delete your own account.",
            )

    # Admin restrictions: cannot modify Super Admin or assign Super Admin
    if actor_role == "admin":
        if target_role == "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin cannot modify or delete Super Admin accounts.",
            )
        if new_role == "super_admin" or new_is_admin is True:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin cannot assign Super Admin privileges.",
            )

    # HR restrictions
    if actor_role == "hr":
        if target_role in ("super_admin", "admin"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot modify or delete Super Admin or Admin accounts.",
            )
        if target_role == "hr" and actor.id != target.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot manage other HR accounts.",
            )
        if new_role in ("super_admin", "admin") or new_is_admin is True:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot assign Admin or Super Admin roles.",
            )
        if new_role in _HR_ROLE_SLUGS and target_role != "hr":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot promote accounts to HR.",
            )
        if deleting:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only a Super Admin can delete accounts.",
            )


def assert_can_delegate_permissions(
    db: Session,
    actor: User,
    requested_perm_keys: Iterable[str],
) -> None:
    """Prevent privilege escalation: non-super_admin actors may only grant permissions they hold."""
    if resolve_user_role(actor) == "super_admin":
        return
    actor_access = compute_effective_access(db, actor)
    allowed = set(actor_access["effective_permissions"])
    if "*" in allowed:
        return
    disallowed = sorted({k for k in requested_perm_keys if k not in allowed})
    if disallowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You cannot grant permissions you do not possess: {', '.join(disallowed[:5])}",
        )


def filter_fields_for_role(data: dict, user: User) -> dict:
    role = resolve_user_role(user)
    if role == "super_admin":
        return data
    hidden = set(ROLE_MATRIX.get(role, ROLE_MATRIX["user"]).get("hidden_fields", []))
    return {k: v for k, v in data.items() if k not in hidden}

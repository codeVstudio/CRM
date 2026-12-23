from typing import Iterable, Optional
from fastapi import Depends, HTTPException, status
from app.api import deps
from app.db.models import User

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
            "home", "tasks", "activities", "calendar",
            "messages", "files", "notifications", "search",
            "hr-dashboard", "hr-recruitment", "hr-employees", "hr-interns",
            "hr-onboarding", "hr-attendance", "hr-leave", "hr-performance",
            "hr-progress", "hr-reports",
        ],
        "write": [
            "tasks", "activities", "messages", "files", "hr_users",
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
            "home", "projects", "tasks", "activities", "calendar",
            "messages", "files", "notifications", "search",
        ],
        "write": ["tasks", "activities", "messages", "files"],
        "hidden_fields": [
            "internal_cost", "margin", "expenses", "value",
            "subtotal", "tax_amount", "total_amount", "tax_id",
            "bank_account", "hourly_rate",
        ],
    },
}


def is_protected_super_admin(user: User) -> bool:
    return (user.email or "").strip().lower() in PROTECTED_SUPER_ADMIN_EMAILS


def resolve_user_role(user: User) -> str:
    if is_protected_super_admin(user) or user.is_admin:
        return "super_admin"
    role = (getattr(user, "role", None) or "user").strip().lower()
    if role in ("super_admin", "admin"):
        return "super_admin"
    if role == "hr":
        return "hr"
    return "user"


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
require_hr_or_super_admin = require_roles(["super_admin", "hr"])


def require_module_write(module_name: str):
    def _checker(current_user: User = Depends(deps.get_current_active_user)) -> User:
        role = resolve_user_role(current_user)
        if role == "super_admin":
            return current_user
        perms = ROLE_MATRIX.get(role, ROLE_MATRIX["user"])
        if "*" in perms["write"] or module_name in perms["write"]:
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
        if new_role is not None and new_role != target_role:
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

    # HR restrictions
    if actor_role == "hr":
        if target_role == "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot modify or delete Super Admin accounts.",
            )
        if target_role == "hr" and actor.id != target.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot manage other HR accounts.",
            )
        if new_role == "super_admin" or new_is_admin is True:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot assign the Super Admin role.",
            )
        if new_role == "hr" and target_role != "hr":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR cannot promote accounts to HR.",
            )
        if deleting:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only a Super Admin can delete accounts.",
            )


def filter_fields_for_role(data: dict, user: User) -> dict:
    role = resolve_user_role(user)
    if role == "super_admin":
        return data
    hidden = set(ROLE_MATRIX.get(role, ROLE_MATRIX["user"]).get("hidden_fields", []))
    return {k: v for k, v in data.items() if k not in hidden}

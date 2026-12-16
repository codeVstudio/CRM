from typing import Iterable
from fastapi import Depends, HTTPException, status
from app.api import deps
from app.db.models import User

VALID_ROLES = {"admin", "sales", "pm", "developer", "finance", "client"}

ROLE_MATRIX: dict[str, dict[str, list[str]]] = {
    "admin": {"modules": ["*"], "write": ["*"], "hidden_fields": []},
    "sales": {
        "modules": [
            "home", "leads", "companies", "contacts", "deals", "activities",
            "tasks", "client-thread", "briefs", "proposals", "contracts",
            "messages", "files", "calendar", "emails", "notifications", "analytics", "search", "ai-assist"
        ],
        "write": ["leads", "companies", "contacts", "deals", "activities", "tasks", "briefs", "proposals", "messages", "emails"],
        "hidden_fields": ["cost", "margin"],
    },
    "pm": {
        "modules": [
            "home", "companies", "contacts", "activities", "tasks", "client-thread",
            "briefs", "proposals", "projects", "contracts", "retention",
            "messages", "files", "calendar", "notifications", "analytics", "team", "search", "ai-assist"
        ],
        "write": ["projects", "tasks", "activities", "briefs", "messages", "files", "retention"],
        "hidden_fields": ["tax_id", "bank_account"],
    },
    "developer": {
        "modules": ["home", "projects", "tasks", "activities", "messages", "files", "calendar", "notifications", "team", "search"],
        "write": ["tasks", "projects", "activities", "messages", "files"],
        "hidden_fields": ["value", "subtotal", "tax_amount", "total_amount"],
    },
    "finance": {
        "modules": ["home", "companies", "proposals", "contracts", "finance", "retention", "projects", "client-thread", "messages", "files", "notifications", "analytics", "search"],
        "write": ["finance", "contracts", "retention", "proposals"],
        "hidden_fields": [],
    },
    "client": {
        "modules": ["client-portal", "projects", "files", "messages", "finance", "briefs", "proposals", "notifications"],
        "write": ["briefs", "proposals", "messages", "projects"],
        "hidden_fields": ["internal_cost", "margin", "expenses"],
    },
}


def resolve_user_role(user: User) -> str:
    if user.is_admin:
        return "admin"
    role = getattr(user, "role", None) or "client"
    return role if role in VALID_ROLES else "client"


def require_roles(allowed_roles: Iterable[str]):
    allowed = set(allowed_roles)

    def _checker(current_user: User = Depends(deps.get_current_active_user)) -> User:
        role = resolve_user_role(current_user)
        if role == "admin" or role in allowed:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{role}' is not permitted for this action.",
        )

    return _checker


def require_module_write(module_name: str):
    def _checker(current_user: User = Depends(deps.get_current_active_user)) -> User:
        role = resolve_user_role(current_user)
        if role == "admin":
            return current_user
        perms = ROLE_MATRIX.get(role, ROLE_MATRIX["client"])
        if "*" in perms["write"] or module_name in perms["write"]:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{role}' has read-only access to '{module_name}'.",
        )

    return _checker


def filter_fields_for_role(data: dict, user: User) -> dict:
    role = resolve_user_role(user)
    if role == "admin":
        return data
    hidden = set(ROLE_MATRIX.get(role, ROLE_MATRIX["client"]).get("hidden_fields", []))
    return {k: v for k, v in data.items() if k not in hidden}

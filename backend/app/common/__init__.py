"""Common backend infrastructure shared by all feature modules.

Modules should import helpers from `app.common` rather than duplicating
API response wrappers, notification dispatch, audit logging, CSV escaping,
pagination, or RBAC permission dependencies.
"""
from app.common.api import ok_response, list_response, raise_not_found, raise_forbidden
from app.common.notifications import send_notification, notify_users, notify_role
from app.common.routing import discover_module_routers
from app.shared.audit import record_audit_log
from app.shared.csv_utils import parse_csv_bytes, build_csv_string
from app.shared.rbac import (
    require_permission,
    require_any_permission,
    require_module_access,
    require_roles,
    require_super_admin,
    require_admin_or_super_admin,
    require_hr_or_super_admin,
    has_permission,
    resolve_user_role,
    compute_effective_access,
    serialize_user,
)

__all__ = [
    "ok_response",
    "list_response",
    "raise_not_found",
    "raise_forbidden",
    "send_notification",
    "notify_users",
    "notify_role",
    "discover_module_routers",
    "record_audit_log",
    "parse_csv_bytes",
    "build_csv_string",
    "require_permission",
    "require_any_permission",
    "require_module_access",
    "require_roles",
    "require_super_admin",
    "require_admin_or_super_admin",
    "require_hr_or_super_admin",
    "has_permission",
    "resolve_user_role",
    "compute_effective_access",
    "serialize_user",
]

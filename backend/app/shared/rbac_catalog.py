from typing import Any
from sqlalchemy.orm import Session
from app.db.models import Role, Permission, RolePermission, User

ACTION_LABELS: dict[str, str] = {
    "view": "View",
    "create": "Create",
    "edit": "Edit",
    "delete": "Delete",
    "approve": "Approve",
    "reject": "Reject",
    "export": "Export",
    "import": "Import",
    "manage_settings": "Manage Settings",
    "view_sensitive": "View Sensitive Data",
}

SENSITIVE_ACTIONS = {"delete", "approve", "reject", "export", "manage_settings", "view_sensitive"}

# Canonical module + feature permission catalog matching frontend MODULE_REGISTRY IDs.
# Adding a future module/action here automatically makes it available in DB & UI.
MODULES_CATALOG: list[dict[str, Any]] = [
    # WORKSPACE
    {"key": "home", "label": "Dashboard / Pulse", "group": "WORKSPACE", "actions": ["view"]},
    {"key": "daily-logs", "label": "Daily Standup", "group": "WORKSPACE", "actions": ["view", "create"]},
    {"key": "client-portal", "label": "Client Portal", "group": "WORKSPACE", "actions": ["view", "approve", "edit"]},
    {"key": "calendar", "label": "Calendar", "group": "WORKSPACE", "actions": ["view", "create", "edit", "delete"]},
    {"key": "timesheets", "label": "Timesheets", "group": "WORKSPACE", "actions": ["view", "create", "edit", "delete", "export", "view_sensitive"]},
    {"key": "notifications", "label": "Notifications", "group": "WORKSPACE", "actions": ["view", "manage_settings"]},

    # HR WORKSPACE
    {"key": "hr-dashboard", "label": "HR Dashboard", "group": "HR WORKSPACE", "actions": ["view", "export"]},
    {"key": "hr-recruitment", "label": "Recruitment", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "approve", "reject", "export"]},
    {"key": "hr-employees", "label": "Employee Management", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "export", "import", "view_sensitive", "approve"]},
    {"key": "hr-interns", "label": "Intern Management", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "export", "import", "view_sensitive"]},
    {"key": "hr-onboarding", "label": "Onboarding", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "approve"]},
    {"key": "hr-attendance", "label": "Attendance", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "approve", "export"]},
    {"key": "hr-leave", "label": "Leave Management", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "approve", "reject", "export"]},
    {"key": "hr-performance", "label": "Performance", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "view_sensitive", "export"]},
    {"key": "hr-progress", "label": "Intern Progress", "group": "HR WORKSPACE", "actions": ["view", "create", "edit", "delete", "approve"]},
    {"key": "hr-reports", "label": "HR Reports", "group": "HR WORKSPACE", "actions": ["view", "export", "view_sensitive"]},

    # CRM & PIPELINE
    {"key": "leads", "label": "Leads", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete", "export", "import"]},
    {"key": "companies", "label": "Clients & Companies", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete", "export", "import"]},
    {"key": "contacts", "label": "Contacts", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete", "export", "import"]},
    {"key": "deals", "label": "Pipeline & Deals", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete", "export", "view_sensitive"]},
    {"key": "client-thread", "label": "Client Thread", "group": "CRM & PIPELINE", "actions": ["view", "create"]},
    {"key": "activities", "label": "Activities", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete"]},
    {"key": "tasks", "label": "Task Management", "group": "CRM & PIPELINE", "actions": ["view", "create", "edit", "delete", "approve"]},

    # DELIVERY & FINANCE
    {"key": "briefs", "label": "Project Briefs", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "approve", "reject"]},
    {"key": "proposals", "label": "Proposals & Quotes", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "approve", "reject", "export"]},
    {"key": "projects", "label": "Project Management", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "approve", "export", "view_sensitive"]},
    {"key": "contracts", "label": "Contracts", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "approve", "export"]},
    {"key": "finance", "label": "Finance & Payroll", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "approve", "reject", "export", "view_sensitive", "manage_settings"]},
    {"key": "retention", "label": "Retention & NPS", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "edit", "delete", "export"]},
    {"key": "messages", "label": "Messages", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "delete"]},
    {"key": "files", "label": "Files", "group": "DELIVERY & FINANCE", "actions": ["view", "create", "delete", "export"]},

    # AUTOMATION & INTELLIGENCE
    {"key": "automations", "label": "Automations", "group": "AUTOMATION", "actions": ["view", "create", "edit", "delete", "manage_settings"]},
    {"key": "emails", "label": "Email Sequences", "group": "AUTOMATION", "actions": ["view", "create", "edit", "delete", "export"]},
    {"key": "analytics", "label": "Reports & Analytics", "group": "AUTOMATION", "actions": ["view", "export", "view_sensitive"]},
    {"key": "ai-assist", "label": "AI Studio", "group": "AUTOMATION", "actions": ["view", "create"]},

    # ADMIN & SYSTEM
    {"key": "team", "label": "Team & Capacity", "group": "ADMIN", "actions": ["view", "create", "edit", "delete", "view_sensitive"]},
    {"key": "admin", "label": "Admin & User Management", "group": "ADMIN", "actions": ["view", "create", "edit", "delete", "export", "manage_settings"]},
    {"key": "settings", "label": "Settings", "group": "ADMIN", "actions": ["view", "manage_settings"]},
]

ALL_MODULE_KEYS: list[str] = [m["key"] for m in MODULES_CATALOG]
MODULE_ACTION_MAP: dict[str, list[str]] = {m["key"]: list(m["actions"]) for m in MODULES_CATALOG}


def permission_key(module_key: str, action: str) -> str:
    return f"{module_key}.{action}"


ALL_PERMISSION_KEYS: list[str] = [
    permission_key(m["key"], action)
    for m in MODULES_CATALOG
    for action in m["actions"]
]

_HR_MODULES = [
    "hr-dashboard", "hr-recruitment", "hr-employees", "hr-interns",
    "hr-onboarding", "hr-attendance", "hr-leave", "hr-performance",
    "hr-progress", "hr-reports",
]

_BASE_WORKSPACE = ["home", "daily-logs", "tasks", "activities", "calendar", "timesheets", "messages", "files", "notifications"]


def _expand(modules: list[str], actions: set[str] | None = None) -> list[str]:
    result: list[str] = []
    for mk in modules:
        for act in MODULE_ACTION_MAP.get(mk, []):
            if actions is None or act in actions:
                result.append(permission_key(mk, act))
    return result


_ADMIN_EXCLUDED_PERMS = {"settings.manage_settings", "admin.manage_settings"}

DEFAULT_ROLES: list[dict[str, Any]] = [
    {
        "slug": "super_admin",
        "name": "Super Admin",
        "description": "Unrestricted full access to all modules, roles, permissions, and system configuration.",
        "hierarchy_level": 100,
        "is_system": True,
        "permissions": ALL_PERMISSION_KEYS,
    },
    {
        "slug": "admin",
        "name": "Admin",
        "description": "Administrative access to manage CRM operations, users, and delegable permissions (cannot modify Super Admin).",
        "hierarchy_level": 80,
        "is_system": True,
        "permissions": [k for k in ALL_PERMISSION_KEYS if k not in _ADMIN_EXCLUDED_PERMS],
    },
    {
        "slug": "hr_manager",
        "name": "HR Manager",
        "description": "Full HR Workspace access including approvals, evaluations, sensitive records, and reports.",
        "hierarchy_level": 55,
        "is_system": True,
        "permissions": _expand(_BASE_WORKSPACE) + _expand(_HR_MODULES) + _expand(["projects"], {"view"}),
    },
    {
        "slug": "hr",
        "name": "HR",
        "description": "Standard HR Workspace access to manage employees, interns, onboarding, attendance, leave, and reports.",
        "hierarchy_level": 50,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "projects"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["tasks", "activities", "messages", "files", "timesheets"], {"view", "create", "edit"})
            + _expand(_HR_MODULES)
        ),
    },
    {
        "slug": "hr_executive",
        "name": "HR Executive",
        "description": "Operational HR access without destructive deletes or sensitive HR report exports.",
        "hierarchy_level": 40,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "projects"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["tasks", "activities", "messages", "files", "timesheets"], {"view", "create", "edit"})
            + _expand(_HR_MODULES, {"view", "create", "edit"})
        ),
    },
    {
        "slug": "developer",
        "name": "Developer",
        "description": "Engineering delivery access for projects, tasks, briefs, calendar, files, and messages.",
        "hierarchy_level": 25,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "briefs"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["projects"], {"view", "edit"})
            + _expand(["tasks", "activities", "messages", "files", "timesheets"], {"view", "create", "edit"})
        ),
    },
    {
        "slug": "employee",
        "name": "Employee",
        "description": "Standard employee access for Pulse, assigned projects, tasks, calendar, messages, and files.",
        "hierarchy_level": 20,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "projects"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["tasks", "activities", "messages", "files", "timesheets"], {"view", "create", "edit"})
        ),
    },
    {
        "slug": "user",
        "name": "User",
        "description": "Standard workspace user with access to Pulse, assigned projects, tasks, activities, calendar, messages, and files.",
        "hierarchy_level": 20,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "projects"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["tasks", "activities", "messages", "files", "timesheets"], {"view", "create", "edit"})
        ),
    },
    {
        "slug": "intern",
        "name": "Intern",
        "description": "Limited workspace access for interns to view assigned tasks, projects, calendar, and messages.",
        "hierarchy_level": 10,
        "is_system": True,
        "permissions": (
            _expand(["home", "calendar", "notifications", "projects", "files"], {"view"})
            + _expand(["daily-logs"], {"view", "create"})
            + _expand(["tasks", "activities", "messages", "timesheets"], {"view", "create", "edit"})
        ),
    },
]


def get_catalog_payload() -> list[dict[str, Any]]:
    return [
        {
            "key": m["key"],
            "label": m["label"],
            "group": m["group"],
            "actions": [
                {
                    "action": act,
                    "key": permission_key(m["key"], act),
                    "label": ACTION_LABELS.get(act, act.replace("_", " ").title()),
                    "is_sensitive": act in SENSITIVE_ACTIONS,
                }
                for act in m["actions"]
            ],
        }
        for m in MODULES_CATALOG
    ]


def ensure_rbac_seeded(db: Session) -> dict[str, Role]:
    """Idempotently sync the permission catalog and default system roles into DB."""
    existing_perms = {p.key: p for p in db.query(Permission).all()}
    newly_created_perm_keys: set[str] = set()
    created_any = False

    for mod in MODULES_CATALOG:
        for act in mod["actions"]:
            pk = permission_key(mod["key"], act)
            if pk not in existing_perms:
                perm = Permission(
                    key=pk,
                    module_key=mod["key"],
                    action=act,
                    label=f"{ACTION_LABELS.get(act, act.title())} {mod['label']}",
                    description=f"Allow '{act}' on {mod['label']}",
                    is_sensitive=act in SENSITIVE_ACTIONS,
                )
                db.add(perm)
                existing_perms[pk] = perm
                newly_created_perm_keys.add(pk)
                created_any = True

    if created_any:
        db.flush()

    existing_roles = {r.slug: r for r in db.query(Role).all()}
    for rdef in DEFAULT_ROLES:
        role = existing_roles.get(rdef["slug"])
        if role is None:
            role = Role(
                slug=rdef["slug"],
                name=rdef["name"],
                description=rdef["description"],
                hierarchy_level=rdef["hierarchy_level"],
                is_system=rdef["is_system"],
                is_active=True,
            )
            db.add(role)
            db.flush()
            existing_roles[rdef["slug"]] = role

            for pk in rdef["permissions"]:
                perm = existing_perms.get(pk)
                if perm:
                    db.add(RolePermission(role_id=role.id, permission_id=perm.id))
            created_any = True
        elif role.slug == "super_admin":
            # Ensure super_admin always owns any newly introduced permissions
            current_rp_ids = {
                rp.permission_id
                for rp in db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
            }
            for perm in existing_perms.values():
                if perm.id not in current_rp_ids:
                    db.add(RolePermission(role_id=role.id, permission_id=perm.id))
                    created_any = True
        elif newly_created_perm_keys:
            # Propagate only newly added catalog permissions to existing system roles
            current_rp_ids = {
                rp.permission_id
                for rp in db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
            }
            for pk in rdef["permissions"]:
                if pk in newly_created_perm_keys:
                    perm = existing_perms.get(pk)
                    if perm and perm.id not in current_rp_ids:
                        db.add(RolePermission(role_id=role.id, permission_id=perm.id))
                        created_any = True

    # Ensure existing HR roles in DB always inherit 'projects.view'
    projects_view_perm = existing_perms.get("projects.view")
    if projects_view_perm:
        for hr_slug in ("hr", "hr_manager", "hr_executive"):
            hr_role = existing_roles.get(hr_slug)
            if not hr_role:
                continue
            has_pv = (
                db.query(RolePermission)
                .filter(
                    RolePermission.role_id == hr_role.id,
                    RolePermission.permission_id == projects_view_perm.id,
                )
                .first()
            )
            if not has_pv:
                db.add(RolePermission(role_id=hr_role.id, permission_id=projects_view_perm.id))
                created_any = True

    if created_any:
        db.commit()

    # Backfill role_id for any legacy users missing it
    missing_users = db.query(User).filter(User.role_id.is_(None)).all()
    if missing_users:
        for u in missing_users:
            slug = (u.role or "user").strip().lower()
            if u.is_admin and slug not in ("super_admin", "admin"):
                slug = "super_admin"
            role = existing_roles.get(slug) or existing_roles.get("user")
            if role:
                u.role_id = role.id
                db.add(u)
        db.commit()

    # Backfill Co-Founder designation for the two founder accounts if not yet set
    cofounder_emails = ("mohamedaffan.ms@codevstudio.in", "mirzakareembaig.f@codevstudio.in")
    cofounders = db.query(User).filter(User.email.in_(cofounder_emails)).all()
    updated_cf = False
    for cf in cofounders:
        if not (cf.designation or "").strip():
            cf.designation = "Co-Founder"
            updated_cf = True
        if cf.role != "super_admin" or not cf.is_admin:
            cf.role = "super_admin"
            cf.is_admin = True
            sa_role = existing_roles.get("super_admin")
            if sa_role:
                cf.role_id = sa_role.id
            updated_cf = True
        if updated_cf:
            db.add(cf)
    if updated_cf:
        db.commit()

    return existing_roles

import os
import sys
import subprocess
import tempfile
from sqlalchemy import create_engine, inspect
from app.core import security
from app.db.models import User


def _login(client, email: str, password: str) -> str:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_dynamic_rbac_lifecycle_and_enforcement(client, db):
    pwd = security.get_password_hash("StrongPass123!")

    sa = User(
        email="dynamic_sa@codevstudio.in",
        name="Dynamic Super Admin",
        hashed_password=pwd,
        status="active",
        role="super_admin",
        is_admin=True,
    )
    db.add(sa)
    db.commit()

    sa_h = _h(_login(client, "dynamic_sa@codevstudio.in", "StrongPass123!"))

    # 1. Super Admin sees actual role_name + full catalog + roles
    sa_me = client.get("/api/v1/auth/me", headers=sa_h)
    assert sa_me.status_code == 200
    assert sa_me.json()["role_name"] == "Super Admin"
    assert "*" in sa_me.json()["effective_permissions"]

    cat = client.get("/api/v1/admin/rbac/catalog", headers=sa_h)
    assert cat.status_code == 200
    assert len(cat.json()["modules"]) >= 25

    roles_res = client.get("/api/v1/admin/rbac/roles", headers=sa_h)
    assert roles_res.status_code == 200
    slugs = {r["slug"] for r in roles_res.json()}
    assert {"super_admin", "admin", "hr", "hr_manager", "developer", "intern", "employee", "user"}.issubset(slugs)

    # 2. Super Admin creates an Admin user (cannot touch super_admin or manage_settings)
    admin_create = client.post(
        "/api/v1/users/",
        headers=sa_h,
        json={
            "name": "Ops Admin",
            "email": "ops_admin@codevstudio.in",
            "password": "StrongPass123!",
            "role": "admin",
            "designation": "Operations Admin",
            "department": "Operations",
            "status": "active",
        },
    )
    assert admin_create.status_code == 201, admin_create.text
    admin_id = admin_create.json()["id"]
    assert admin_create.json()["role_name"] == "Admin"
    assert admin_create.json()["designation"] == "Operations Admin"

    admin_h = _h(_login(client, "ops_admin@codevstudio.in", "StrongPass123!"))

    # Admin sees own role_name "Admin" (NOT "Super Admin")
    assert client.get("/api/v1/auth/me", headers=admin_h).json()["role_name"] == "Admin"

    # Admin CANNOT modify Super Admin or create Super Admin
    assert client.patch(f"/api/v1/users/{sa.id}", headers=admin_h, json={"role": "user"}).status_code == 403
    assert (
        client.post(
            "/api/v1/users/",
            headers=admin_h,
            json={"name": "Fake SA", "email": "fake_sa@codevstudio.in", "password": "StrongPass123!", "role": "super_admin"},
        ).status_code
        == 403
    )

    # Admin CANNOT escalate self or grant permission they lack (settings.manage_settings)
    assert (
        client.put(
            f"/api/v1/admin/rbac/users/{admin_id}/permissions",
            headers=admin_h,
            json={"module_access": {}, "permission_overrides": {"settings.manage_settings": "allow"}},
        ).status_code
        == 403
    )

    # 3. Admin creates a Developer user and checks dynamic role label
    dev_res = client.post(
        "/api/v1/users/",
        headers=admin_h,
        json={
            "name": "Dev One",
            "email": "dev_one@codevstudio.in",
            "password": "StrongPass123!",
            "role": "developer",
            "designation": "Frontend Engineer",
            "department": "Engineering",
            "status": "active",
        },
    )
    assert dev_res.status_code == 201, dev_res.text
    dev_id = dev_res.json()["id"]
    dev_h = _h(_login(client, "dev_one@codevstudio.in", "StrongPass123!"))
    assert client.get("/api/v1/auth/me", headers=dev_h).json()["role_name"] == "Developer"

    # Admin cannot grant a permission Admin does not own
    assert (
        client.put(
            f"/api/v1/admin/rbac/users/{dev_id}/permissions",
            headers=admin_h,
            json={"module_access": {}, "permission_overrides": {"settings.manage_settings": "allow"}},
        ).status_code
        == 403
    )

    # 4. Dashboard-only user cannot access HR, Finance, Leads, Deals, Companies, Contacts
    dash_only = client.post(
        "/api/v1/users/",
        headers=sa_h,
        json={
            "name": "Dash Only",
            "email": "dashonly@codevstudio.in",
            "password": "StrongPass123!",
            "role": "intern",
            "status": "active",
            "module_access": {
                "home": True,
                "finance": False,
                "leads": False,
                "deals": False,
                "companies": False,
                "contacts": False,
                "projects": False,
                "tasks": False,
                "hr-dashboard": False,
            },
        },
    )
    assert dash_only.status_code == 201, dash_only.text
    dash_id = dash_only.json()["id"]
    dash_h = _h(_login(client, "dashonly@codevstudio.in", "StrongPass123!"))
    assert client.get("/api/v1/auth/me", headers=dash_h).json()["role_name"] == "Intern"

    assert client.get("/api/v1/finance-v2/summary", headers=dash_h).status_code == 403
    assert client.get("/api/v1/leads-v2", headers=dash_h).status_code == 403
    assert client.get("/api/v1/deals", headers=dash_h).status_code == 403
    assert client.get("/api/v1/crm/companies", headers=dash_h).status_code == 403
    assert client.get("/api/v1/crm/contacts", headers=dash_h).status_code == 403
    assert client.get("/api/v1/projects-v2", headers=dash_h).status_code == 403
    assert client.get("/api/v1/tasks-v2", headers=dash_h).status_code == 403
    assert client.get("/api/v1/hr/dashboard", headers=dash_h).status_code == 403

    # 5. Live permission update: grant View-only on companies & contacts (takes effect immediately!)
    old_ver = client.get("/api/v1/auth/me", headers=dash_h).json()["permissions_version"]
    upd = client.put(
        f"/api/v1/admin/rbac/users/{dash_id}/permissions",
        headers=sa_h,
        json={
            "module_access": {"home": True, "companies": True, "contacts": True},
            "permission_overrides": {
                "companies.view": "allow",
                "contacts.view": "allow",
                "contacts.delete": "deny",
            },
        },
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["permissions_version"] > old_ver

    # View succeeds, Create/Edit/Delete/Export are rejected (403)
    assert client.get("/api/v1/crm/companies", headers=dash_h).status_code == 200
    assert client.get("/api/v1/crm/contacts", headers=dash_h).status_code == 200
    assert client.post("/api/v1/crm/companies", headers=dash_h, json={"name": "Blocked Corp"}).status_code == 403
    assert (
        client.post(
            "/api/v1/crm/contacts",
            headers=dash_h,
            json={"name": "Blocked", "email": "blocked@test.com"},
        ).status_code
        == 403
    )
    assert (
        client.post("/api/v1/crm/contacts/bulk", headers=dash_h, json={"ids": [1], "action": "delete"}).status_code
        == 403
    )
    assert client.get("/api/v1/crm/contacts/export-csv", headers=dash_h).status_code == 403

    # 6. Super Admin can create a custom role and assign it
    custom_role = client.post(
        "/api/v1/admin/rbac/roles",
        headers=sa_h,
        json={
            "name": "QA Engineer",
            "description": "Quality assurance role",
            "hierarchy_level": 30,
            "permissions": ["home.view", "projects.view", "tasks.view", "tasks.create"],
        },
    )
    assert custom_role.status_code == 201, custom_role.text
    role_upd = client.patch(
        f"/api/v1/users/{dash_id}",
        headers=sa_h,
        json={"role": custom_role.json()["slug"]},
    )
    assert role_upd.status_code == 200
    assert client.get("/api/v1/auth/me", headers=dash_h).json()["role_name"] == "QA Engineer"


def test_alembic_dynamic_rbac_migration_roundtrip():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tf:
        tmp_path = tf.name
    eng = None
    try:
        db_url = f"sqlite:///{tmp_path.replace(os.sep, '/')}"
        backend_dir = os.path.dirname(os.path.dirname(__file__))
        env = os.environ.copy()
        env["MIGRATION_DATABASE_URL"] = db_url
        env["DATABASE_URL"] = db_url
        env["ENVIRONMENT"] = "local"

        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=backend_dir, env=env, check=True)

        eng = create_engine(db_url)
        tables = set(inspect(eng).get_table_names())
        assert {"roles", "permissions", "role_permissions", "user_module_access", "user_permission_overrides"}.issubset(tables)
        user_cols = {c["name"] for c in inspect(eng).get_columns("users")}
        assert {"role_id", "designation", "department", "permissions_version"}.issubset(user_cols)
        eng.dispose()
        eng = None

        subprocess.run([sys.executable, "-m", "alembic", "downgrade", "c3d4e5f60004"], cwd=backend_dir, env=env, check=True)
        eng = create_engine(db_url)
        tables_after = set(inspect(eng).get_table_names())
        assert "roles" not in tables_after
        eng.dispose()
        eng = None

        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=backend_dir, env=env, check=True)
    finally:
        if eng is not None:
            eng.dispose()
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

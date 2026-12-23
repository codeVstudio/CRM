import os
import tempfile
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from alembic import command
from alembic.config import Config
from app.core import security
from app.db.models import User


def _login(client, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_three_level_rbac_and_super_admin_protection(client, db):
    pwd = security.get_password_hash("StrongPass123!")

    affan = User(
        email="mohamedaffan.ms@codevstudio.in",
        name="Mohamed Affan M S",
        hashed_password=pwd,
        status="active",
        role="super_admin",
        is_admin=True,
    )
    mirza = User(
        email="mirzakareembaig.f@codevstudio.in",
        name="Mirza Kareem Baig F",
        hashed_password=pwd,
        status="active",
        role="super_admin",
        is_admin=True,
    )
    hr1 = User(
        email="hr1@codevstudio.in",
        name="HR One",
        hashed_password=pwd,
        status="active",
        role="hr",
        is_admin=False,
    )
    hr2 = User(
        email="hr2@codevstudio.in",
        name="HR Two",
        hashed_password=pwd,
        status="active",
        role="hr",
        is_admin=False,
    )
    emp1 = User(
        email="intern1@codevstudio.in",
        name="Intern One",
        hashed_password=pwd,
        status="active",
        role="user",
        is_admin=False,
    )
    emp2 = User(
        email="intern2@codevstudio.in",
        name="Intern Two",
        hashed_password=pwd,
        status="active",
        role="user",
        is_admin=False,
    )
    db.add_all([affan, mirza, hr1, hr2, emp1, emp2])
    db.commit()

    sa_h = _headers(_login(client, "mohamedaffan.ms@codevstudio.in", "StrongPass123!")["access_token"])
    hr_h = _headers(_login(client, "hr1@codevstudio.in", "StrongPass123!")["access_token"])
    u1_h = _headers(_login(client, "intern1@codevstudio.in", "StrongPass123!")["access_token"])

    # 1. Super Admin has full access to users, permissions, audit logs, finance, leads, deals
    assert client.get("/api/v1/users/", headers=sa_h).status_code == 200
    perms = client.get("/api/v1/admin/permissions", headers=sa_h)
    assert perms.status_code == 200
    assert set(perms.json()["roles"]) == {"super_admin", "hr", "user"}
    assert client.get("/api/v1/admin/audit-logs", headers=sa_h).status_code == 200
    assert client.get("/api/v1/finance-v2/summary", headers=sa_h).status_code == 200
    assert client.get("/api/v1/leads-v2", headers=sa_h).status_code == 200
    assert client.get("/api/v1/deals", headers=sa_h).status_code == 200

    # 2. Protected Super Admin accounts cannot be demoted, suspended, deactivated, or deleted
    assert client.patch(f"/api/v1/admin/users/{mirza.id}/role", json={"role": "hr"}, headers=sa_h).status_code == 403
    assert client.patch(f"/api/v1/users/{mirza.id}", json={"status": "deactivated"}, headers=sa_h).status_code == 403
    assert client.patch(f"/api/v1/users/{mirza.id}", json={"is_admin": False}, headers=sa_h).status_code == 403
    assert client.delete(f"/api/v1/users/{mirza.id}", headers=sa_h).status_code == 403

    # Self-demotion & self-delete blocked
    assert client.patch(f"/api/v1/admin/users/{affan.id}/role", json={"role": "user"}, headers=sa_h).status_code == 403
    assert client.delete(f"/api/v1/users/{affan.id}", headers=sa_h).status_code == 403

    # 3. HR permissions & restrictions
    hr_list = client.get("/api/v1/users/", headers=hr_h)
    assert hr_list.status_code == 200
    hr_emails = {u["email"] for u in hr_list.json()}
    assert "intern1@codevstudio.in" in hr_emails
    assert "hr1@codevstudio.in" in hr_emails
    assert "mohamedaffan.ms@codevstudio.in" not in hr_emails
    assert "hr2@codevstudio.in" not in hr_emails

    # HR can create a 'user' account
    created = client.post(
        "/api/v1/users/",
        json={"name": "New Intern", "email": "newintern@codevstudio.in", "password": "Password123!", "role": "user"},
        headers=hr_h,
    )
    assert created.status_code == 201
    assert created.json()["role"] == "user"
    assert created.json()["is_admin"] is False

    # HR CANNOT create super_admin or hr
    assert client.post(
        "/api/v1/users/",
        json={"name": "Fake SA", "email": "fakesa@codevstudio.in", "password": "Password123!", "role": "super_admin"},
        headers=hr_h,
    ).status_code == 403
    assert client.post(
        "/api/v1/users/",
        json={"name": "Fake HR", "email": "fakehr@codevstudio.in", "password": "Password123!", "role": "hr"},
        headers=hr_h,
    ).status_code == 403

    # HR CANNOT modify Super Admin or other HR or promote self/user to super_admin
    assert client.patch(f"/api/v1/users/{affan.id}", json={"status": "suspended"}, headers=hr_h).status_code == 403
    assert client.patch(f"/api/v1/users/{hr2.id}", json={"status": "suspended"}, headers=hr_h).status_code == 403
    assert client.patch(f"/api/v1/users/{emp1.id}", json={"role": "super_admin"}, headers=hr_h).status_code == 403
    assert client.patch(f"/api/v1/users/{hr1.id}", json={"role": "super_admin"}, headers=hr_h).status_code == 403

    # HR CANNOT access system admin, audit logs, api keys, finance, leads, deals
    assert client.get("/api/v1/admin/permissions", headers=hr_h).status_code == 403
    assert client.get("/api/v1/admin/audit-logs", headers=hr_h).status_code == 403
    assert client.get("/api/v1/admin/api-keys", headers=hr_h).status_code == 403
    assert client.get("/api/v1/finance-v2/summary", headers=hr_h).status_code == 403
    assert client.get("/api/v1/leads-v2", headers=hr_h).status_code == 403
    assert client.get("/api/v1/deals", headers=hr_h).status_code == 403
    assert client.get(f"/api/v1/users/{affan.id}", headers=hr_h).status_code == 403
    assert client.get(f"/api/v1/users/{hr2.id}", headers=hr_h).status_code == 403

    # 4. Normal User permissions & restrictions
    me_prof = client.get("/api/v1/users/me/profile", headers=u1_h)
    assert me_prof.status_code == 200
    assert me_prof.json()["email"] == "intern1@codevstudio.in"

    upd_prof = client.patch("/api/v1/users/me/profile", json={"name": "Intern One Updated"}, headers=u1_h)
    assert upd_prof.status_code == 200
    assert upd_prof.json()["name"] == "Intern One Updated"
    assert upd_prof.json()["role"] == "user"

    # User CANNOT read/modify others, list users, or access HR/admin/finance/leads/deals
    assert client.get("/api/v1/users/", headers=u1_h).status_code == 403
    assert client.get(f"/api/v1/users/{emp2.id}", headers=u1_h).status_code == 403
    assert client.patch(f"/api/v1/users/{emp1.id}", json={"role": "super_admin"}, headers=u1_h).status_code == 403
    assert client.get("/api/v1/admin/permissions", headers=u1_h).status_code == 403
    assert client.get("/api/v1/finance-v2/summary", headers=u1_h).status_code == 403
    assert client.get("/api/v1/leads-v2", headers=u1_h).status_code == 403
    assert client.get("/api/v1/deals", headers=u1_h).status_code == 403

    # Open registration ALWAYS creates 'user' role (no self-promotion)
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "selfreg@test.com", "name": "Self Reg", "password": "Password123!", "role": "super_admin"},
    )
    assert reg.status_code == 200
    assert reg.json()["role"] == "user"
    assert reg.json()["is_admin"] is False


def test_alembic_three_level_rbac_migration_upgrade_and_downgrade():
    import subprocess
    import sys

    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tf:
        db_path = tf.name
    try:
        db_url = f"sqlite:///{db_path.replace(os.sep, '/')}"
        backend_dir = os.path.dirname(os.path.dirname(__file__))
        env = os.environ.copy()
        env["MIGRATION_DATABASE_URL"] = db_url
        env["DATABASE_URL"] = db_url
        env["ENVIRONMENT"] = "local"

        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "f9a1c3d20001"],
            cwd=backend_dir,
            env=env,
            check=True,
        )

        eng = create_engine(db_url)
        with eng.begin() as conn:
            conn.execute(text(
                "INSERT INTO users (email, name, hashed_password, status, is_admin, role, modules, capacity_hours_per_week, hourly_rate, two_factor_enabled) "
                "VALUES ('mohamedaffan.ms@codevstudio.in', 'Mohamed Affan M S', 'hash1', 'active', 1, 'admin', '[]', 40, 2500, 0), "
                "('mirzakareembaig.f@codevstudio.in', 'Mirza Kareem Baig F', 'hash2', 'active', 1, 'admin', '[]', 40, 2500, 0), "
                "('legacy_sales@test.com', 'Legacy Sales', 'hash3', 'active', 0, 'sales', '[]', 40, 2500, 0), "
                "('legacy_hr@test.com', 'Legacy HR', 'hash4', 'active', 0, 'hr', '[]', 40, 2500, 0)"
            ))

        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=backend_dir,
            env=env,
            check=True,
        )
        with eng.connect() as conn:
            rows = dict(conn.execute(text("SELECT email, role FROM users")).fetchall())
            assert rows["mohamedaffan.ms@codevstudio.in"] == "super_admin"
            assert rows["mirzakareembaig.f@codevstudio.in"] == "super_admin"
            assert rows["legacy_sales@test.com"] == "user"
            assert rows["legacy_hr@test.com"] == "hr"

            hashes = dict(conn.execute(text("SELECT email, hashed_password FROM users")).fetchall())
            assert hashes["mohamedaffan.ms@codevstudio.in"] == "hash1"
            assert hashes["mirzakareembaig.f@codevstudio.in"] == "hash2"

        subprocess.run(
            [sys.executable, "-m", "alembic", "downgrade", "f9a1c3d20001"],
            cwd=backend_dir,
            env=env,
            check=True,
        )
        with eng.connect() as conn:
            rows = dict(conn.execute(text("SELECT email, role FROM users")).fetchall())
            assert rows["mohamedaffan.ms@codevstudio.in"] == "admin"
            assert rows["mirzakareembaig.f@codevstudio.in"] == "admin"
        eng.dispose()
    finally:
        if os.path.exists(db_path):
            os.remove(db_path)

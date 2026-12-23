import os
import subprocess
import sys
import tempfile
from app.core import security
from app.db.models import User


def _login(client, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_hr_workspace_full_flow_and_role_boundaries(client, db):
    pwd = security.get_password_hash("StrongPass123!")
    sa = User(email="sa_hr@codevstudio.in", name="SA", hashed_password=pwd, status="active", role="super_admin", is_admin=True)
    hr = User(email="hr_ws@codevstudio.in", name="Madhumitha T", hashed_password=pwd, status="active", role="hr", is_admin=False)
    intern = User(email="int_ws@codevstudio.in", name="Shahid Abdulla S", hashed_password=pwd, status="active", role="user", is_admin=False)
    db.add_all([sa, hr, intern])
    db.commit()

    sa_h = _h(_login(client, "sa_hr@codevstudio.in", "StrongPass123!")["access_token"])
    hr_h = _h(_login(client, "hr_ws@codevstudio.in", "StrongPass123!")["access_token"])
    u_h = _h(_login(client, "int_ws@codevstudio.in", "StrongPass123!")["access_token"])

    # Normal user blocked from ALL HR endpoints
    for ep in ("/hr/dashboard", "/hr/candidates", "/hr/profiles", "/hr/onboarding", "/hr/attendance", "/hr/leaves", "/hr/evaluations", "/hr/internship-progress", "/hr/reports/employees"):
        assert client.get(f"/api/v1{ep}", headers=u_h).status_code == 403

    # HR blocked from Super Admin APIs
    for ep in ("/admin/permissions", "/admin/audit-logs", "/admin/api-keys", "/finance-v2/summary", "/leads-v2", "/deals"):
        assert client.get(f"/api/v1{ep}", headers=hr_h).status_code == 403

    # HR full workflow
    cand = client.post("/api/v1/hr/candidates", json={"name": "Asha K", "email": "asha@test.in", "position": "Backend Intern"}, headers=hr_h)
    assert cand.status_code == 201
    assert client.patch(f"/api/v1/hr/candidates/{cand.json()['id']}", json={"stage": "interview", "feedback": "Strong Python"}, headers=hr_h).status_code == 200

    emp = client.post("/api/v1/hr/profiles", json={"person_type": "employee", "full_name": "Riya Sharma", "email": "riya@codevstudio.in", "department": "Engineering"}, headers=hr_h)
    assert emp.status_code == 201

    int_prof = client.post(
        "/api/v1/hr/profiles",
        json={
            "person_type": "intern",
            "full_name": "Karan Mehta",
            "email": "karan@codevstudio.in",
            "mentor_name": "Mohamed Affan M S",
            "create_user_account": True,
            "password": "InternPass123!",
        },
        headers=hr_h,
    )
    assert int_prof.status_code == 201
    pid = int_prof.json()["id"]

    # Linked login account must strictly be 'user' role (never hr/super_admin)
    created_u = db.query(User).filter(User.email == "karan@codevstudio.in").first()
    assert created_u is not None and created_u.role == "user" and created_u.is_admin is False

    ob = client.post("/api/v1/hr/onboarding", json={"profile_id": pid, "title": "Submit ID Proof", "task_type": "document"}, headers=hr_h)
    assert ob.status_code == 201
    assert client.patch(f"/api/v1/hr/onboarding/{ob.json()['id']}", json={"status": "completed", "document_submitted": True}, headers=hr_h).status_code == 200

    att = client.post("/api/v1/hr/attendance", json={"profile_id": pid, "attendance_date": "2026-12-23", "status": "present", "check_in": "09:30"}, headers=hr_h)
    assert att.status_code == 201

    lv = client.post("/api/v1/hr/leaves", json={"profile_id": pid, "leave_type": "casual", "start_date": "2026-12-28", "end_date": "2026-12-29", "days": 2}, headers=hr_h)
    assert lv.status_code == 201
    assert client.patch(f"/api/v1/hr/leaves/{lv.json()['id']}/review", json={"status": "approved"}, headers=hr_h).status_code == 200

    ev = client.post("/api/v1/hr/evaluations", json={"profile_id": pid, "evaluation_type": "intern", "period": "Dec 2026", "rating": 5, "feedback": "Excellent"}, headers=hr_h)
    assert ev.status_code == 201

    prog = client.post("/api/v1/hr/internship-progress", json={"profile_id": pid, "milestone_title": "REST API Module", "task_completion_pct": 85}, headers=hr_h)
    assert prog.status_code == 201

    dash = client.get("/api/v1/hr/dashboard", headers=hr_h).json()
    assert dash["total_employees"] >= 1
    assert dash["total_interns"] >= 1
    assert dash["pending_candidates"] >= 1
    assert dash["avg_internship_progress_pct"] == 85

    for rtype in ("employees", "interns", "attendance", "leaves", "recruitment", "performance"):
        assert client.get(f"/api/v1/hr/reports/{rtype}", headers=hr_h).status_code == 200

    # Super Admin can also access HR workspace
    assert client.get("/api/v1/hr/dashboard", headers=sa_h).status_code == 200


def test_alembic_hr_workspace_migration_upgrade_and_downgrade():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tf:
        db_path = tf.name
    try:
        db_url = f"sqlite:///{db_path.replace(os.sep, '/')}"
        backend_dir = os.path.dirname(os.path.dirname(__file__))
        env = os.environ.copy()
        env["MIGRATION_DATABASE_URL"] = db_url
        env["DATABASE_URL"] = db_url
        env["ENVIRONMENT"] = "local"

        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=backend_dir, env=env, check=True)
        subprocess.run([sys.executable, "-m", "alembic", "downgrade", "a1b2c3d40002"], cwd=backend_dir, env=env, check=True)
    finally:
        if os.path.exists(db_path):
            os.remove(db_path)

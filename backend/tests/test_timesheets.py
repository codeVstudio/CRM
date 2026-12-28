from app.core import security
from app.db.models import User, Project, Company


def _login(client, email: str, password: str) -> str:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_timesheets_crud_isolation_and_cost_sync(client, db):
    pwd = security.get_password_hash("StrongPass123!")

    admin = User(
        email="ts_admin@codevstudio.in",
        name="TS Admin",
        hashed_password=pwd,
        status="active",
        role="super_admin",
        is_admin=True,
    )
    emp1 = User(
        email="ts_emp1@codevstudio.in",
        name="TS Emp One",
        hashed_password=pwd,
        status="active",
        role="employee",
        hourly_rate=2000,
    )
    emp2 = User(
        email="ts_emp2@codevstudio.in",
        name="TS Emp Two",
        hashed_password=pwd,
        status="active",
        role="intern",
        hourly_rate=1000,
    )
    comp = Company(name="TS Test Client")
    db.add(comp)
    db.add_all([admin, emp1, emp2])
    db.flush()
    proj = Project(name="Timesheet Demo App", status="active", budget=50000, actual_cost=0, company_id=comp.id, user_id=admin.id)
    db.add(proj)
    db.commit()
    db.refresh(proj)

    admin_h = _h(_login(client, "ts_admin@codevstudio.in", "StrongPass123!"))
    e1_h = _h(_login(client, "ts_emp1@codevstudio.in", "StrongPass123!"))
    e2_h = _h(_login(client, "ts_emp2@codevstudio.in", "StrongPass123!"))

    # 1. Emp1 logs 3.5 billable hours (3.5 * 2000 = 7000)
    c1 = client.post(
        "/api/v1/timesheets",
        headers=e1_h,
        json={
            "project_id": proj.id,
            "hours": 3.5,
            "billable": True,
            "notes": "=SUM(1,2) API work",
            "logged_date": "2026-12-20",
        },
    )
    assert c1.status_code == 201, c1.text
    e1_id = c1.json()["id"]
    db.refresh(proj)
    assert proj.actual_cost == 7000

    # 2. Emp2 logs 2 non-billable hours (cost unchanged)
    c2 = client.post(
        "/api/v1/timesheets",
        headers=e2_h,
        json={"project_id": proj.id, "hours": 2, "billable": False, "logged_date": "2026-12-21"},
    )
    assert c2.status_code == 201, c2.text
    db.refresh(proj)
    assert proj.actual_cost == 7000

    # 3. Isolation: Emp1 sees only own entry; Admin sees both
    l1 = client.get("/api/v1/timesheets", headers=e1_h).json()
    assert l1["can_view_all"] is False
    assert l1["summary"]["entry_count"] == 1
    assert l1["summary"]["billable_hours"] == 3.5

    la = client.get("/api/v1/timesheets", headers=admin_h).json()
    assert la["can_view_all"] is True
    assert la["summary"]["entry_count"] == 2
    assert la["summary"]["total_hours"] == 5.5

    # 4. Emp2 cannot edit or delete Emp1's entry
    assert client.patch(f"/api/v1/timesheets/{e1_id}", headers=e2_h, json={"hours": 1}).status_code == 403
    assert client.delete(f"/api/v1/timesheets/{e1_id}", headers=e2_h).status_code == 403

    # 5. Emp1 edits own entry to 5 hours (5 * 2000 = 10000)
    u1 = client.patch(f"/api/v1/timesheets/{e1_id}", headers=e1_h, json={"hours": 5})
    assert u1.status_code == 200
    db.refresh(proj)
    assert proj.actual_cost == 10000

    # 6. CSV export returns text/csv and escapes formula cells
    csv_res = client.get("/api/v1/timesheets/export-csv", headers=e1_h)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "'=SUM(1,2)" in csv_res.text

    # 7. Delete reverses project cost back to 0
    d1 = client.delete(f"/api/v1/timesheets/{e1_id}", headers=e1_h)
    assert d1.status_code == 200
    db.refresh(proj)
    assert proj.actual_cost == 0

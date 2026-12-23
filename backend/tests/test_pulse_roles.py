from datetime import datetime, timezone
from app.core import security
from app.db.models import (
    Company,
    Deal,
    Invoice,
    Payment,
    Lead,
    Project,
    Task,
    User,
    HrProfile,
    HrCandidate,
    HrAttendanceRecord,
    HrLeaveRequest,
    HrEvaluation,
    HrInternshipProgress,
    HrOnboardingItem,
    Notification,
    CalendarEvent,
)


def _login(client, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_role_based_pulse_and_data_isolation(client, db):
    pwd = security.get_password_hash("StrongPass123!")
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")

    comp = Company(name="Acme Corp", status="active")
    db.add(comp)
    db.flush()

    sa = User(email="sa_pulse@codevstudio.in", name="Admin One", hashed_password=pwd, status="active", role="super_admin", is_admin=True, capacity_hours_per_week=40)
    hr = User(email="hr_pulse@codevstudio.in", name="HR One", hashed_password=pwd, status="active", role="hr", is_admin=False, capacity_hours_per_week=40)
    intern_a = User(email="intern_a@codevstudio.in", name="Intern Alpha", hashed_password=pwd, status="active", role="user", is_admin=False, company_id=comp.id)
    intern_b = User(email="intern_b@codevstudio.in", name="Intern Beta", hashed_password=pwd, status="active", role="user", is_admin=False)
    emp = User(email="emp_pulse@codevstudio.in", name="Employee One", hashed_password=pwd, status="active", role="user", is_admin=False)
    db.add_all([sa, hr, intern_a, intern_b, emp])
    db.flush()

    # Company-wide finance/sales records (must NOT leak to HR or User)
    deal = Deal(title="Big ERP Deal", company_id=comp.id, stage="proposal", value=500000)
    inv = Invoice(invoice_number="INV-PULSE-001", status="sent", subtotal=100000, tax_amount=18000, total_amount=118000, company_id=comp.id)
    db.add_all([deal, inv])
    db.flush()
    db.add(Payment(amount=50000, invoice_id=inv.id, company_id=comp.id))
    db.add(Lead(business_name="Prospect Labs", acquisition_stage="new", estimated_value=200000))

    proj = Project(name="Portal Build", status="active", company_id=comp.id, user_id=sa.id)
    db.add(proj)
    db.flush()

    # Tasks scoped per user
    db.add(Task(title="Alpha Task", status="todo", priority="high", creator_id=sa.id, assigned_user_id=intern_a.id, project_id=proj.id))
    db.add(Task(title="Beta Secret Task", status="todo", priority="medium", creator_id=sa.id, assigned_user_id=intern_b.id))

    # HR Profiles
    p_a = HrProfile(user_id=intern_a.id, person_type="intern", full_name="Intern Alpha", email=intern_a.email, status="active", mentor_name="Admin One", assigned_project="Portal Build")
    p_b = HrProfile(user_id=intern_b.id, person_type="intern", full_name="Intern Beta", email=intern_b.email, status="active", mentor_name="HR One")
    p_e = HrProfile(user_id=emp.id, person_type="employee", full_name="Employee One", email=emp.email, status="active", department="Engineering")
    db.add_all([p_a, p_b, p_e])
    db.flush()

    # HR Operational Data
    db.add(HrCandidate(name="Candidate One", email="cand1@test.in", position="React Intern", stage="interview"))
    db.add(HrOnboardingItem(profile_id=p_a.id, title="Sign NDA", status="pending"))
    db.add(HrAttendanceRecord(profile_id=p_a.id, attendance_date=today, status="present", check_in="09:30"))
    db.add(HrAttendanceRecord(profile_id=p_b.id, attendance_date=today, status="absent"))
    db.add(HrLeaveRequest(profile_id=p_a.id, leave_type="casual", start_date=today, end_date=today, days=1, status="pending"))
    db.add(HrLeaveRequest(profile_id=p_b.id, leave_type="sick", start_date=today, end_date=today, days=1, status="approved"))
    db.add(HrEvaluation(profile_id=p_a.id, evaluation_type="intern", period="Q4 2026", rating=4, feedback="Good progress", status="completed"))
    db.add(HrEvaluation(profile_id=p_b.id, evaluation_type="intern", period="Q4 2026", rating=2, feedback="Private Beta Eval", status="draft"))
    db.add(HrInternshipProgress(profile_id=p_a.id, milestone_title="API Integration", task_completion_pct=75, status="in_progress"))
    db.add(HrInternshipProgress(profile_id=p_b.id, milestone_title="Beta Secret Milestone", task_completion_pct=40, status="in_progress"))

    db.add(CalendarEvent(title="Alpha Standup", event_type="meeting", start_at=now, owner_id=intern_a.id))
    db.add(Notification(user_id=intern_a.id, title="Alpha Alert", body="Task assigned"))
    db.add(Notification(user_id=hr.id, title="HR Alert", body="Leave pending"))
    db.commit()

    # 1. Super Admin Pulse
    sa_h = _h(_login(client, sa.email, "StrongPass123!")["access_token"])
    sa_res = client.get("/api/v1/home/pulse", headers=sa_h)
    assert sa_res.status_code == 200
    sa_data = sa_res.json()
    assert sa_data["role"] == "super_admin"
    assert sa_data["summary"]["open_deals"] >= 1
    assert sa_data["summary"]["revenue_collected"] >= 50000
    assert sa_data["summary"]["total_employees"] >= 1
    assert sa_data["summary"]["total_interns"] >= 2
    assert sa_data["summary"]["active_projects"] >= 1

    # 2. HR Pulse (NO finance, sales, deals, leads, invoices)
    hr_h = _h(_login(client, hr.email, "StrongPass123!")["access_token"])
    hr_res = client.get("/api/v1/home/pulse", headers=hr_h)
    assert hr_res.status_code == 200
    hr_data = hr_res.json()
    assert hr_data["role"] == "hr"
    for forbidden_key in ("revenue_collected", "open_deals", "pending_invoices", "new_leads", "total_capacity_hours"):
        assert forbidden_key not in hr_data["summary"]
    for item in hr_data["items"]:
        assert item["category"] not in ("at_risk", "invoice", "new_lead", "followup")
    assert hr_data["summary"]["pending_candidates"] >= 1
    assert hr_data["summary"]["upcoming_interviews"] >= 1
    assert hr_data["summary"]["today_present"] >= 1
    assert hr_data["summary"]["today_absent"] >= 1
    assert hr_data["summary"]["pending_leaves"] >= 1
    assert hr_data["summary"]["pending_onboarding"] >= 1
    assert any(n["title"] == "HR Alert" for n in hr_data["notifications"])

    # 3. Intern A Pulse (personal only + internship_progress)
    a_h = _h(_login(client, intern_a.email, "StrongPass123!")["access_token"])
    a_res = client.get("/api/v1/home/pulse", headers=a_h)
    assert a_res.status_code == 200
    a_data = a_res.json()
    assert a_data["role"] == "user"
    assert a_data["person_type"] == "intern"
    assert [t["title"] for t in a_data["tasks"]] == ["Alpha Task"]
    assert [p["milestone_title"] for p in a_data["internship_progress"]] == ["API Integration"]
    assert [e["feedback"] for e in a_data["evaluations"]] == ["Good progress"]
    assert a_data["summary"]["today_attendance"] == "present"
    assert len(a_data["leaves"]) == 1 and a_data["leaves"][0]["status"] == "pending"
    assert [ev["title"] for ev in a_data["schedule"]] == ["Alpha Standup"]
    assert [n["title"] for n in a_data["notifications"]] == ["Alpha Alert"]
    # Verify zero finance/sales/admin leak
    assert "revenue_collected" not in a_data["summary"]
    assert "open_deals" not in a_data["summary"]
    assert "Beta Secret Task" not in str(a_data)
    assert "Beta Secret Milestone" not in str(a_data)
    assert "Private Beta Eval" not in str(a_data)

    # 4. Employee Pulse (NO internship_progress)
    e_h = _h(_login(client, emp.email, "StrongPass123!")["access_token"])
    e_res = client.get("/api/v1/home/pulse", headers=e_h)
    assert e_res.status_code == 200
    e_data = e_res.json()
    assert e_data["role"] == "user"
    assert e_data["person_type"] == "employee"
    assert e_data["internship_progress"] == []
    assert e_data["tasks"] == []

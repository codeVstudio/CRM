from app.core import security
from app.db.models import User, HrProfile


def _login(client, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_profile_management_and_password_change_all_roles(client, db):
    pwd = security.get_password_hash("InitialPass123!")
    sa = User(email="sa_prof@codevstudio.in", name="SA Old", hashed_password=pwd, status="active", role="super_admin", is_admin=True)
    hr = User(email="hr_prof@codevstudio.in", name="HR Old", hashed_password=pwd, status="active", role="hr", is_admin=False)
    intern = User(email="int_prof@codevstudio.in", name="Intern Old", hashed_password=pwd, status="active", role="user", is_admin=False)
    other = User(email="other_prof@codevstudio.in", name="Other Intern", hashed_password=pwd, status="active", role="user", is_admin=False)
    db.add_all([sa, hr, intern, other])
    db.commit()

    sa_h = _h(_login(client, "sa_prof@codevstudio.in", "InitialPass123!")["access_token"])
    hr_h = _h(_login(client, "hr_prof@codevstudio.in", "InitialPass123!")["access_token"])
    int_h = _h(_login(client, "int_prof@codevstudio.in", "InitialPass123!")["access_token"])

    # 1-3. All 3 roles can update own name & phone, never role or password hash leak
    for hdr, new_name, expected_role in (
        (sa_h, "SA Updated", "super_admin"),
        (hr_h, "HR Updated", "hr"),
        (int_h, "Intern Updated", "user"),
    ):
        res = client.patch("/api/v1/users/me/profile", json={"name": new_name, "phone": "9999999999", "role": "super_admin"}, headers=hdr)
        assert res.status_code == 200
        body = res.json()
        assert body["name"] == new_name
        assert body["phone"] == "9999999999"
        assert body["role"] == expected_role
        assert "hashed_password" not in body

    # 4-5. Password change: wrong current password rejected; correct succeeds
    bad = client.post(
        "/api/v1/users/me/change-password",
        json={"current_password": "WrongPassword!", "new_password": "NewStrongPassword123!"},
        headers=int_h,
    )
    assert bad.status_code == 400

    ok = client.post(
        "/api/v1/users/me/change-password",
        json={"current_password": "InitialPass123!", "new_password": "NewStrongPassword123!"},
        headers=int_h,
    )
    assert ok.status_code == 200
    assert _login(client, "int_prof@codevstudio.in", "NewStrongPassword123!")["access_token"]

    # 6. Intern cannot access another intern's private profile
    assert client.get(f"/api/v1/users/{other.id}", headers=int_h).status_code == 403


def test_intern_account_linking_directory_edit_and_details(client, db):
    pwd = security.get_password_hash("StrongPass123!")
    hr = User(email="hr_intern_link@codevstudio.in", name="HR Link", hashed_password=pwd, status="active", role="hr", is_admin=False)
    existing_intern_user = User(email="exist_int@codevstudio.in", name="Existing Intern", hashed_password=pwd, status="active", role="user", is_admin=False)
    db.add_all([hr, existing_intern_user])
    db.commit()

    hr_h = _h(_login(client, "hr_intern_link@codevstudio.in", "StrongPass123!")["access_token"])

    # HR creates a NEW intern with linked user account
    created = client.post(
        "/api/v1/hr/profiles",
        json={
            "person_type": "intern",
            "full_name": "Linked Intern",
            "email": "linked_int@codevstudio.in",
            "phone": "8888888888",
            "department": "Engineering",
            "mentor_name": "Mohamed Affan M S",
            "start_date": "2026-12-01",
            "end_date": "2027-03-01",
            "create_user_account": True,
            "password": "InternLogin123!",
        },
        headers=hr_h,
    )
    assert created.status_code == 201
    prof_id = created.json()["id"]
    assert created.json()["user_id"] is not None

    # Duplicate email profile rejected with 409
    dup = client.post(
        "/api/v1/hr/profiles",
        json={"person_type": "intern", "full_name": "Dup", "email": "linked_int@codevstudio.in"},
        headers=hr_h,
    )
    assert dup.status_code == 409

    # Existing user account can be linked without creating a duplicate User
    linked_existing = client.post(
        "/api/v1/hr/profiles",
        json={"person_type": "intern", "full_name": "Existing Intern", "email": "exist_int@codevstudio.in"},
        headers=hr_h,
    )
    assert linked_existing.status_code == 201
    assert linked_existing.json()["user_id"] == existing_intern_user.id
    assert db.query(User).filter(User.email == "exist_int@codevstudio.in").count() == 1

    # Newly created intern appears in Interns directory & search
    directory = client.get("/api/v1/hr/profiles?person_type=intern&search=Linked", headers=hr_h)
    assert directory.status_code == 200
    assert any(r["email"] == "linked_int@codevstudio.in" for r in directory.json())

    # HR edits intern profile
    upd = client.patch(f"/api/v1/hr/profiles/{prof_id}", json={"mentor_name": "Mirza Kareem Baig F", "status": "onboarding"}, headers=hr_h)
    assert upd.status_code == 200
    assert upd.json()["mentor_name"] == "Mirza Kareem Baig F"

    # HR views intern profile details
    det = client.get(f"/api/v1/hr/profiles/{prof_id}/details", headers=hr_h)
    assert det.status_code == 200
    assert det.json()["profile"]["id"] == prof_id

    # Intern can view their own permitted HR profile via /users/me/hr-profile
    int_h = _h(_login(client, "linked_int@codevstudio.in", "InternLogin123!")["access_token"])
    own_hr = client.get("/api/v1/users/me/hr-profile", headers=int_h)
    assert own_hr.status_code == 200
    assert own_hr.json()["email"] == "linked_int@codevstudio.in"
    assert own_hr.json()["mentor_name"] == "Mirza Kareem Baig F"

    # Intern CANNOT view HR directory or details
    assert client.get(f"/api/v1/hr/profiles/{prof_id}/details", headers=int_h).status_code == 403

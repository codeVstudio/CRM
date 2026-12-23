from app.core import security
from app.db.models import User


def test_auth_refresh_and_password_reset(client, db):
    # Register a user (open registration always assigns 'user' role)
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "m2_user@codevstudio.in", "name": "M2 User", "password": "secret123", "role": "sales"},
    )
    assert r.status_code == 200
    assert r.json()["role"] == "user"

    # Login and get refresh token
    login_res = client.post(
        "/api/v1/auth/login",
        data={"username": "m2_user@codevstudio.in", "password": "secret123"},
    )
    assert login_res.status_code == 200
    tokens = login_res.json()
    assert tokens["access_token"]
    assert tokens["refresh_token"]

    # Refresh token rotation
    ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert ref_res.status_code == 200
    assert ref_res.json()["access_token"] != ""

    # Forgot + Reset password
    fp = client.post("/api/v1/auth/forgot-password", json={"email": "m2_user@codevstudio.in"})
    assert fp.status_code == 200
    reset_tok = fp.json()["dev_reset_token"]
    rp = client.post("/api/v1/auth/reset-password", json={"token": reset_tok, "new_password": "newpass456"})
    assert rp.status_code == 200

    # Verify new password works
    login_new = client.post(
        "/api/v1/auth/login",
        data={"username": "m2_user@codevstudio.in", "password": "newpass456"},
    )
    assert login_new.status_code == 200


def test_rbac_and_dynamic_settings(client, db):
    # Non-admin sales token cannot access /admin/permissions
    sales_login = client.post(
        "/api/v1/auth/login",
        data={"username": "m2_user@codevstudio.in", "password": "newpass456"},
    ).json()
    sales_headers = {"Authorization": f"Bearer {sales_login['access_token']}"}
    forbidden = client.get("/api/v1/admin/permissions", headers=sales_headers)
    assert forbidden.status_code == 403

    # Admin token can access /admin/permissions and /settings-v2/pipeline-stages
    admin_login = client.post(
        "/api/v1/auth/login",
        data={"username": "admin_test@test.com", "password": "password"},
    ).json()
    admin_headers = {"Authorization": f"Bearer {admin_login['access_token']}"}

    perms = client.get("/api/v1/admin/permissions", headers=admin_headers)
    assert perms.status_code == 200
    assert "super_admin" in perms.json()["roles"]
    assert "hr" in perms.json()["roles"]
    assert "user" in perms.json()["roles"]

    stages = client.get("/api/v1/settings-v2/pipeline-stages", headers=admin_headers)
    assert stages.status_code == 200
    assert len(stages.json()) >= 5

    # Search & AI assist
    sr = client.get("/api/v1/search?q=M2", headers=admin_headers)
    assert sr.status_code == 200

    ai = client.post(
        "/api/v1/ai/email-draft",
        json={"recipient_name": "Rohan", "company_name": "Acme", "goal": "proposal"},
        headers=admin_headers,
    )
    assert ai.status_code == 200
    assert "Acme" in ai.json()["subject"]

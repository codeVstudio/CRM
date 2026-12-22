from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.limiter import limiter
from app.db.models import User

PASSWORD = "password123"


def _register_and_login(client, email):
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "name": "Sec Test", "password": PASSWORD},
    )
    res = client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD})
    assert res.status_code == 200
    return res.json()


def test_refresh_token_is_rejected_as_access_token(client):
    tokens = _register_and_login(client, "sec_refresh@test.com")
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['refresh_token']}"},
    )
    assert res.status_code == 401


def test_access_token_still_works(client):
    tokens = _register_and_login(client, "sec_access@test.com")
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert res.status_code == 200


def test_forgot_password_exposes_token_only_in_local(client, monkeypatch):
    _register_and_login(client, "sec_forgot@test.com")

    local = client.post("/api/v1/auth/forgot-password", json={"email": "sec_forgot@test.com"})
    assert local.status_code == 200
    assert "dev_reset_token" in local.json()

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    prod = client.post("/api/v1/auth/forgot-password", json={"email": "sec_forgot@test.com"})
    assert prod.status_code == 200
    assert "dev_reset_token" not in prod.json()


def test_expired_reset_token_is_rejected(client, db):
    _register_and_login(client, "sec_expired@test.com")
    token = client.post(
        "/api/v1/auth/forgot-password", json={"email": "sec_expired@test.com"}
    ).json()["dev_reset_token"]

    user = db.query(User).filter(User.email == "sec_expired@test.com").first()
    user.reset_token_expires = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()

    res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "newpassword123"},
    )
    assert res.status_code == 400


def test_reset_rejects_short_password(client):
    _register_and_login(client, "sec_short@test.com")
    token = client.post(
        "/api/v1/auth/forgot-password", json={"email": "sec_short@test.com"}
    ).json()["dev_reset_token"]

    res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "short"},
    )
    assert res.status_code == 400


def test_reset_revokes_existing_refresh_tokens(client):
    tokens = _register_and_login(client, "sec_revoke@test.com")
    token = client.post(
        "/api/v1/auth/forgot-password", json={"email": "sec_revoke@test.com"}
    ).json()["dev_reset_token"]

    res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "newpassword123"},
    )
    assert res.status_code == 200

    old_refresh = client.post(
        "/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert old_refresh.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        data={"username": "sec_revoke@test.com", "password": "newpassword123"},
    )
    assert new_login.status_code == 200


def test_login_is_rate_limited(client):
    limiter.enabled = True
    try:
        codes = [
            client.post(
                "/api/v1/auth/login",
                data={"username": "nobody@test.com", "password": "wrong-password"},
            ).status_code
            for _ in range(12)
        ]
        assert 429 in codes
    finally:
        limiter.enabled = False

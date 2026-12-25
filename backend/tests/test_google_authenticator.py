import pyotp


def test_google_authenticator_full_lifecycle(client):
    email = "totp_staff@codevstudio.internal"
    password = "StrongPassword123!"

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "name": "TOTP Staff", "password": password},
    )
    assert reg.status_code == 200

    # 1. Login without 2FA returns tokens directly
    login1 = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert login1.status_code == 200
    d1 = login1.json()
    assert d1["requires_2fa"] is False
    assert d1["mfa_token"] is None
    assert d1["access_token"]
    headers = {"Authorization": f"Bearer {d1['access_token']}"}

    # 2. Setup Google Authenticator returns secret, otpauth URI, and SVG QR code
    setup_res = client.post("/api/v1/auth/google-authenticator/setup", headers=headers)
    assert setup_res.status_code == 200
    setup_data = setup_res.json()
    secret = setup_data["secret"]
    assert len(secret) >= 16
    assert "otpauth://totp/" in setup_data["otpauth_uri"]
    assert setup_data["qr_svg_data_uri"].startswith("data:image/svg+xml;base64,")

    totp = pyotp.TOTP(secret)
    valid_code = totp.now()
    wrong_code = "000000" if valid_code != "000000" else "999999"

    # 3. Wrong code during verify-setup fails
    bad_verify = client.post(
        "/api/v1/auth/google-authenticator/verify-setup",
        headers=headers,
        json={"code": wrong_code},
    )
    assert bad_verify.status_code == 400

    # Valid code enables 2FA
    good_verify = client.post(
        "/api/v1/auth/google-authenticator/verify-setup",
        headers=headers,
        json={"code": totp.now()},
    )
    assert good_verify.status_code == 200
    assert good_verify.json()["two_factor_enabled"] is True

    # 4. Wrong password fails BEFORE 2FA prompt; correct email + password pauses for 6-digit code
    wrong_pw_login = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "WrongPassword123!"},
    )
    assert wrong_pw_login.status_code == 400

    login2 = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert login2.status_code == 200
    d2 = login2.json()
    assert d2["requires_2fa"] is True
    assert d2["mfa_token"]
    assert d2["access_token"] is None

    # mfa_token cannot be used directly as an API access token
    mfa_as_bearer = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {d2['mfa_token']}"},
    )
    assert mfa_as_bearer.status_code in (401, 403)

    # 5. Wrong code on verify-code fails
    bad_step2 = client.post(
        "/api/v1/auth/login/verify-code",
        json={"mfa_token": d2["mfa_token"], "code": wrong_code},
    )
    assert bad_step2.status_code == 400

    # Valid code completes login and issues session tokens
    good_step2 = client.post(
        "/api/v1/auth/login/verify-code",
        json={"mfa_token": d2["mfa_token"], "code": totp.now()},
    )
    assert good_step2.status_code == 200
    d3 = good_step2.json()
    assert d3["requires_2fa"] is False
    assert d3["access_token"]
    assert d3["refresh_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {d3['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["two_factor_enabled"] is True

    # 6. Disable requires both valid password and valid 6-digit code
    bad_disable = client.post(
        "/api/v1/auth/google-authenticator/disable",
        headers={"Authorization": f"Bearer {d3['access_token']}"},
        json={"password": "WrongPassword!", "code": totp.now()},
    )
    assert bad_disable.status_code == 400

    good_disable = client.post(
        "/api/v1/auth/google-authenticator/disable",
        headers={"Authorization": f"Bearer {d3['access_token']}"},
        json={"password": password, "code": totp.now()},
    )
    assert good_disable.status_code == 200
    assert good_disable.json()["two_factor_enabled"] is False

    # Login returns tokens directly again
    login3 = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert login3.status_code == 200
    assert login3.json()["requires_2fa"] is False
    assert login3.json()["access_token"]

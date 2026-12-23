import main as entrypoint
from app.main import app as core_app
from app.core.config import Settings


def test_entrypoint_exports_same_fastapi_app():
    assert entrypoint.app is core_app


def test_expected_routes_registered_with_api_v1_prefix():
    paths = core_app.openapi()["paths"]
    assert "/health" in paths and "get" in paths["/health"]
    assert "/api/v1/health" in paths and "get" in paths["/api/v1/health"]
    assert "/api/v1/auth/login" in paths and "post" in paths["/api/v1/auth/login"]
    assert "/api/v1/auth/me" in paths and "get" in paths["/api/v1/auth/me"]
    assert "/api/v1/auth/logout" in paths and "post" in paths["/api/v1/auth/logout"]


def test_health_and_login_endpoints_not_404(client):
    r_root = client.get("/health")
    assert r_root.status_code == 200
    assert r_root.json()["status"] == "ok"

    r_v1 = client.get("/api/v1/health")
    assert r_v1.status_code == 200
    assert r_v1.json()["status"] == "ok"

    r_login = client.post(
        "/api/v1/auth/login",
        data={"username": "nonexistent@example.com", "password": "wrongpassword"},
    )
    assert r_login.status_code == 400


def test_cors_origins_trailing_slash_normalized():
    s = Settings(
        CORS_ORIGINS="https://crm.codevstudio.in/, https://crm-peach-phi.vercel.app/ , https://crm.codevstudio.in",
    )
    assert s.cors_origins_list == [
        "https://crm.codevstudio.in",
        "https://crm-peach-phi.vercel.app",
    ]


def test_cors_preflight_allows_production_origins_and_blocks_unknown():
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.testclient import TestClient
    from app.main import REQUIRED_PRODUCTION_ORIGINS

    # Test with the exact production middleware config directly
    test_app = FastAPI()
    test_app.add_middleware(
        CORSMiddleware,
        allow_origins=list(REQUIRED_PRODUCTION_ORIGINS),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With", "X-CSRF-Token"],
    )

    @test_app.post("/api/v1/auth/login")
    def _dummy():
        return {"ok": True}

    tc = TestClient(test_app)
    for origin in ("https://crm.codevstudio.in", "https://crm-peach-phi.vercel.app"):
        res = tc.options(
            "/api/v1/auth/login",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,authorization,x-csrf-token",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == origin
        assert res.headers.get("access-control-allow-credentials") == "true"

    bad = tc.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert bad.status_code == 400
    assert "access-control-allow-origin" not in bad.headers

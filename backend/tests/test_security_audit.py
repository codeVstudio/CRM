from datetime import datetime, timedelta, timezone
from app.core import security
from app.db.models import User, Company, Project, Invoice, Lead, Deal, Proposal
from app.shared.csv_utils import build_csv_string
from app.shared.pagination import paginate_list


def _login(client, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_refresh_token_rejected_as_access_token(client):
    tokens = _login(client, "admin_test@test.com", "password")
    res = client.get("/api/v1/auth/me", headers=_headers(tokens["refresh_token"]))
    assert res.status_code == 401


def test_logout_revokes_refresh_token(client):
    tokens = _login(client, "admin_test@test.com", "password")
    out = client.post("/api/v1/auth/logout", json={"refresh_token": tokens["refresh_token"]})
    assert out.status_code == 200
    assert out.json()["logged_out"] is True
    retry = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert retry.status_code == 401


def test_expired_reset_token_rejected(client, db):
    u = User(
        email="expired_reset@test.com",
        name="Expired Reset",
        hashed_password=security.get_password_hash("password123"),
        status="active",
        role="client",
        reset_token="expired-tok-xyz",
        reset_token_expires=datetime.now(timezone.utc) - timedelta(minutes=5),
    )
    db.add(u)
    db.commit()

    res = client.post("/api/v1/auth/reset-password", json={"token": "expired-tok-xyz", "new_password": "newpassword123"})
    assert res.status_code == 400


def test_client_isolation_portal_thread_search_and_finance(client, db):
    comp_a = Company(name="Client Alpha Pvt Ltd", industry="Tech", status="active")
    comp_b = Company(name="Client Beta Pvt Ltd", industry="Retail", status="active")
    db.add_all([comp_a, comp_b])
    db.flush()

    proj_b = Project(name="Beta Secret Project", status="active", company_id=comp_b.id, user_id=1)
    inv_b = Invoice(
        invoice_number="INV-26-9001",
        company_id=comp_b.id,
        status="sent",
        subtotal=100000,
        tax_amount=18000,
        total_amount=118000,
    )
    client_a = User(
        email="client_alpha@test.com",
        name="Alpha User",
        hashed_password=security.get_password_hash("alpha123456"),
        status="active",
        role="client",
        company_id=comp_a.id,
    )
    client_no_comp = User(
        email="client_orphan@test.com",
        name="Orphan Client",
        hashed_password=security.get_password_hash("orphan123456"),
        status="active",
        role="client",
        company_id=None,
    )
    dev_user = User(
        email="dev_sec@test.com",
        name="Dev User",
        hashed_password=security.get_password_hash("dev12345678"),
        status="active",
        role="developer",
    )
    db.add_all([proj_b, inv_b, client_a, client_no_comp, dev_user])
    db.commit()

    alpha_h = _headers(_login(client, "client_alpha@test.com", "alpha123456")["access_token"])
    orphan_h = _headers(_login(client, "client_orphan@test.com", "orphan123456")["access_token"])
    dev_h = _headers(_login(client, "dev_sec@test.com", "dev12345678")["access_token"])

    # Client A cannot request Client B portal or thread
    assert client.get(f"/api/v1/client-portal/overview?company_id={comp_b.id}", headers=alpha_h).status_code == 403
    assert client.get(f"/api/v1/client-thread/{comp_b.id}", headers=alpha_h).status_code == 403

    # Orphan client does NOT fall back to Company.first()
    orphan_portal = client.get("/api/v1/client-portal/overview", headers=orphan_h)
    assert orphan_portal.status_code == 200
    assert orphan_portal.json()["company"] is None
    assert orphan_portal.json()["projects"] == []

    # Client A search does not leak Client B project or invoice
    sr = client.get("/api/v1/search?q=Beta", headers=alpha_h).json()
    assert sr["results"] == []

    # Client A finance list does not contain Client B invoice
    invs = client.get("/api/v1/finance-v2/invoices", headers=alpha_h).json()
    assert all(i["company_id"] == comp_a.id for i in invs)

    # Developer cannot access finance summary/invoices/expenses or forecast
    assert client.get("/api/v1/finance-v2/summary", headers=dev_h).status_code == 403
    assert client.get("/api/v1/finance-v2/invoices", headers=dev_h).status_code == 403
    assert client.get("/api/v1/finance-v2/expenses", headers=dev_h).status_code == 403
    assert client.get("/api/v1/deals/forecast", headers=dev_h).status_code == 403
    assert client.get(f"/api/v1/client-thread/{comp_b.id}", headers=dev_h).status_code == 403

    # Client cannot mutate leads, deals, or finance
    assert client.post("/api/v1/leads-v2", json={"business_name": "Evil"}, headers=alpha_h).status_code == 403
    assert client.post("/api/v1/deals", json={"title": "Evil"}, headers=alpha_h).status_code == 403
    assert client.post(
        "/api/v1/finance-v2/invoices",
        json={"company_id": comp_a.id, "line_items": [{"qty": 1, "unit_price": 100}]},
        headers=alpha_h,
    ).status_code == 403


def test_workflow_guards_honeypot_lost_reason_idempotency(client, db):
    admin_h = _headers(_login(client, "admin_test@test.com", "password")["access_token"])

    # Honeypot rejects spam
    spam = client.post(
        "/api/v1/leads-v2/public-capture",
        json={"business_name": "Spam Corp", "website_honeypot": "http://spam.example"},
    )
    assert spam.status_code == 400

    # Lead conversion is idempotent
    lead = client.post(
        "/api/v1/leads-v2",
        json={"business_name": "Idemp Tech", "email": "hi@idemp.in", "estimated_value": 300000},
        headers=admin_h,
    ).json()
    c1 = client.post(f"/api/v1/leads-v2/{lead['id']}/convert", headers=admin_h).json()
    c2 = client.post(f"/api/v1/leads-v2/{lead['id']}/convert", headers=admin_h).json()
    assert c1["deal_id"] == c2["deal_id"]
    assert c2.get("already_converted") is True

    # Moving deal to 'lost' requires win_loss_reason
    bad_lost = client.patch(
        f"/api/v1/deals/{c1['deal_id']}/stage",
        json={"stage": "lost"},
        headers=admin_h,
    )
    assert bad_lost.status_code == 400
    ok_lost = client.patch(
        f"/api/v1/deals/{c1['deal_id']}/stage",
        json={"stage": "lost", "win_loss_reason": "Budget deferred"},
        headers=admin_h,
    )
    assert ok_lost.status_code == 200

    # Proposal repeat acceptance returns 409 (no duplicate projects)
    prop = client.post(
        "/api/v1/proposals-v2",
        json={
            "company_id": c1["company_id"],
            "title": "Single Project Proposal",
            "line_items": [{"description": "MVP", "qty": 1, "unit_price": 100000}],
        },
        headers=admin_h,
    ).json()
    a1 = client.post(f"/api/v1/proposals-v2/{prop['id']}/accept", json={"signed_by": "CEO"}, headers=admin_h)
    a2 = client.post(f"/api/v1/proposals-v2/{prop['id']}/accept", json={"signed_by": "CEO"}, headers=admin_h)
    assert a1.status_code == 200
    assert a2.status_code == 409

    # Sequential FY invoice numbering <= 16 chars and Decimal totals
    inv1 = client.post(
        "/api/v1/finance-v2/invoices",
        json={
            "company_id": c1["company_id"],
            "tax_rate": 18.0,
            "line_items": [{"description": "Item", "qty": 3, "unit_price": 33333}],
        },
        headers=admin_h,
    ).json()
    assert len(inv1["invoice_number"]) <= 16
    assert inv1["subtotal"] == 99999
    assert inv1["tax_amount"] == 18000
    assert inv1["total_amount"] == 117999


def test_csv_formula_escaping_and_pagination_cap():
    csv_text = build_csv_string(["name", "note"], [{"name": "=cmd|'/c calc'!A0", "note": "+123"}])
    assert "'=cmd|'/c calc'!A0" in csv_text
    assert "'+123" in csv_text

    paged = paginate_list(list(range(250)), page=1, page_size=500)
    assert paged["page_size"] == 100
    assert len(paged["items"]) == 100


def test_security_headers_present(client):
    res = client.get("/health")
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "Content-Security-Policy" in res.headers

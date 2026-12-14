import os
import respx
import httpx
from unittest import mock

def test_phase12_real_providers(client, monkeypatch):
    # Setup users
    admin_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    
    # --- 1. Test Leads creation
    lead_data = {
        "business_name": "Respx Mock Business",
        "website_url": "https://example.com",
        "industry": "Tech"
    }
    res = client.post("/api/v1/acquisition/leads", json=lead_data, headers=admin_headers)
    assert res.status_code == 200
    lead_id = res.json()["id"]

    # --- 2. Test Discovery (Unconfigured)
    monkeypatch.delenv("ACQUISITION_DISCOVERY_API_KEY", raising=False)
    res = client.post("/api/v1/acquisition/discovery/run", json={"industry": "Tech", "location": "NY"}, headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "provider_not_configured"

    # --- 3. Test Discovery (Configured + Mocked)
    monkeypatch.setenv("ACQUISITION_DISCOVERY_API_KEY", "mock_key")
    monkeypatch.setenv("ACQUISITION_DISCOVERY_CX", "mock_cx")
    with respx.mock:
        respx.get("https://customsearch.googleapis.com/customsearch/v1").respond(
            status_code=200, 
            json={"items": [{"title": "Mock Business", "link": "https://mock.com"}]}
        )
        res = client.post("/api/v1/acquisition/discovery/run", json={"industry": "Tech", "location": "NY"}, headers=admin_headers)
        assert res.status_code == 200
        assert res.json()["status"] == "success"
        assert len(res.json()["results"]) == 1
        assert res.json()["results"][0]["business_name"] == "Mock Business"

    # --- 4. Test AI Research (SSRF check + OpenAI Mock)
    monkeypatch.setenv("ACQUISITION_AI_API_KEY", "mock_openai")
    
    # We must patch is_safe_url to avoid DNS lookups breaking in CI/tests, but let's see if it works for example.com
    # To be safe, we mock `extract_website_text` and `generate_research` OR use respx.
    # Let's mock `extract_website_text` partially or just let it hit example.com? No, tests shouldn't hit internet.
    # Actually, we can use respx to mock example.com too!
    with respx.mock:
        respx.get("https://example.com").respond(status_code=200, text="<html><body>Mock Tech Business SEO issues</body></html>", headers={"Content-Type": "text/html", "Content-Length": "100"})
        respx.post("https://api.openai.com/v1/chat/completions").respond(
            status_code=200,
            json={
                "choices": [{
                    "message": {
                        "content": '{"summary": "A tech business", "website_observations": "Looks good", "missing_services": ["SEO"], "confidence": 95}'
                    }
                }]
            }
        )
        
        # Also need to mock socket.gethostbyname for is_safe_url to pass
        with mock.patch("socket.gethostbyname", return_value="8.8.8.8"):
            res = client.post(f"/api/v1/acquisition/research/run?lead_id={lead_id}", headers=admin_headers)
            assert res.status_code == 200
            data = res.json()
            assert data["confidence"] == 95
            assert "SEO" in data["content"]["missing_services"]
            assert data["content"]["evidence_urls"] == ["https://example.com"]

    # --- 5. Test Outreach Draft & Send
    res = client.post("/api/v1/acquisition/outreach", json={
        "lead_id": lead_id,
        "channel": "email",
        "recipient_info": "contact@mock.com",
        "content": "Hello."
    }, headers=admin_headers)
    draft_id = res.json()["id"]

    # Approve
    res = client.patch(f"/api/v1/acquisition/outreach/{draft_id}/approve", headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "approved"

    # Send (Unconfigured)
    monkeypatch.delenv("ACQUISITION_EMAIL_API_KEY", raising=False)
    res = client.post(f"/api/v1/acquisition/outreach/{draft_id}/send", headers=admin_headers)
    assert res.status_code == 503

    # Send (Configured + Mocked)
    monkeypatch.setenv("ACQUISITION_EMAIL_API_KEY", "mock_resend")
    with respx.mock:
        respx.post("https://api.resend.com/emails").respond(
            status_code=200,
            json={"id": "mock_resend_id_123"}
        )
        res = client.post(f"/api/v1/acquisition/outreach/{draft_id}/send", headers=admin_headers)
        assert res.status_code == 200
        assert res.json()["status"] == "sent"
        assert res.json()["provider_reference"] == "mock_resend_id_123"

    # Try to send again (Should fail)
    res = client.post(f"/api/v1/acquisition/outreach/{draft_id}/send", headers=admin_headers)
    assert res.status_code == 400

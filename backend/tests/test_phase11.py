def test_phase11_workflow(client):
    # Setup users
    admin_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    client_res = client.post("/api/v1/auth/register", json={"email": "client_g@test.com", "name": "Client G", "password": "pwd"})
    user_id = client_res.json()["id"]

    client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": ["Team", "Analytics", "Audit Logs", "Settings"]}, 
        headers=admin_headers
    )

    client_login = client.post("/api/v1/auth/login", data={"username": "client_g@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    client_headers = {"Authorization": f"Bearer {client_token}"}

    client.post("/api/v1/companies/", json={"name": "Company G"}, headers=client_headers)
    company_id = client.get("/api/v1/companies/me", headers=client_headers).json()["id"]

    # 1. Analytics (should be 0)
    res = client.get("/api/v1/analytics", headers=client_headers)
    assert res.status_code == 200
    assert res.json()["total_projects"] == 0

    # 2. Team
    res = client.get(f"/api/v1/team?company_id={company_id}", headers=client_headers)
    assert res.status_code == 200
    assert len(res.json()) >= 1 # The client themselves

    # 3. Settings
    res = client.post("/api/v1/settings", json={"key": "theme", "value": "dark", "company_id": company_id}, headers=client_headers)
    assert res.status_code == 200
    
    res = client.get(f"/api/v1/settings?company_id={company_id}", headers=client_headers)
    assert res.status_code == 200
    assert res.json()[0]["value"] == "dark"

    # 4. Audit Logs (will be empty since we didn't inject any, just test endpoint)
    res = client.get("/api/v1/audit-logs", headers=client_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)

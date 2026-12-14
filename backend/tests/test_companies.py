def test_create_and_update_company(client):
    # Register client
    res = client.post("/api/v1/auth/register", json={"email": "co@test.com", "name": "Company User", "password": "pwd"})
    user_id = res.json()["id"]

    # Admin login to activate user
    admin_login = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_login.json()["access_token"]
    
    # Activate user
    client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": []}, 
        headers={"Authorization": f"Bearer {admin_token}"}
    )

    # Client login
    client_login = client.post("/api/v1/auth/login", data={"username": "co@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {client_token}"}

    # 1. Fetch company (should be 404)
    res = client.get("/api/v1/companies/me", headers=headers)
    assert res.status_code == 404
    
    # 2. Create company
    company_data = {
        "name": "My Test Company",
        "industry": "Tech",
        "description": "A great tech company."
    }
    res = client.post("/api/v1/companies/", json=company_data, headers=headers)
    assert res.status_code == 200
    assert res.json()["name"] == "My Test Company"
    assert res.json()["id"] is not None
    
    # 3. Fetch company again (should be 200)
    res = client.get("/api/v1/companies/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["industry"] == "Tech"
    
    # 4. Update company
    res = client.patch("/api/v1/companies/me", json={"website": "https://example.com"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["website"] == "https://example.com"
    assert res.json()["name"] == "My Test Company" # unchanged field

def test_unauthorized_users_cannot_access_company(client):
    # Register an inactive client
    client.post("/api/v1/auth/register", json={"email": "co2@test.com", "name": "Inactive User", "password": "pwd"})
    client_login = client.post("/api/v1/auth/login", data={"username": "co2@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {client_token}"}
    
    # Try to access company endpoint (should be 403 Forbidden because not active)
    res = client.get("/api/v1/companies/me", headers=headers)
    assert res.status_code == 403

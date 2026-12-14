def test_phase9_workflow(client):
    # Setup users
    admin_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    client_res = client.post("/api/v1/auth/register", json={"email": "client_d@test.com", "name": "Client D", "password": "pwd"})
    user_id = client_res.json()["id"]

    client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": ["Messages", "Files"]}, 
        headers=admin_headers
    )

    client_login = client.post("/api/v1/auth/login", data={"username": "client_d@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    client_headers = {"Authorization": f"Bearer {client_token}"}

    client.post("/api/v1/companies/", json={"name": "Company D"}, headers=client_headers)
    company_id = client.get("/api/v1/companies/me", headers=client_headers).json()["id"]

    # 1. Client creates message
    res = client.post("/api/v1/messages", json={"content": "Hello", "company_id": company_id}, headers=client_headers)
    assert res.status_code == 200
    msg_id = res.json()["id"]

    # 2. Client gets messages
    res = client.get(f"/api/v1/messages?company_id={company_id}", headers=client_headers)
    assert res.status_code == 200
    assert len(res.json()) == 1

    # 3. Client creates file
    res = client.post("/api/v1/files", json={"filename": "test.png", "file_url": "http://img", "company_id": company_id}, headers=client_headers)
    assert res.status_code == 200
    file_id = res.json()["id"]

    # 4. Admin deletes file
    res = client.delete(f"/api/v1/files/{file_id}", headers=admin_headers)
    assert res.status_code == 200

    # 5. Check isolation
    res = client.get(f"/api/v1/messages?company_id={999}", headers=client_headers)
    assert res.status_code == 403

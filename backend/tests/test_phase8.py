def test_phase8_workflow(client):
    # Setup users
    admin_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    client_res = client.post("/api/v1/auth/register", json={"email": "client_c@test.com", "name": "Client C", "password": "pwd"})
    user_id = client_res.json()["id"]

    client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": ["Projects"]}, 
        headers=admin_headers
    )

    client_login = client.post("/api/v1/auth/login", data={"username": "client_c@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    client_headers = {"Authorization": f"Bearer {client_token}"}

    client.post("/api/v1/companies/", json={"name": "Company C"}, headers=client_headers)
    company_id = client.get("/api/v1/companies/me", headers=client_headers).json()["id"]

    # 1. Admin creates project
    project = client.post("/api/v1/projects/", json={"name": "P8", "company_id": company_id}, headers=admin_headers).json()
    project_id = project["id"]

    # 2. Admin creates task
    task = client.post("/api/v1/tasks", json={"title": "Task 1", "project_id": project_id}, headers=admin_headers).json()
    task_id = task["id"]
    
    # 3. Client updates task status
    res = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "in_progress"}, headers=client_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "in_progress"
    
    # Client cannot update priority
    res = client.patch(f"/api/v1/tasks/{task_id}", json={"priority": "high"}, headers=client_headers)
    assert res.status_code == 403

    # 4. Admin creates milestone
    ms = client.post("/api/v1/milestones", json={"name": "MS 1", "project_id": project_id}, headers=admin_headers).json()
    assert ms["name"] == "MS 1"

    # 5. Admin creates deliverable
    deliv = client.post("/api/v1/deliverables", json={"title": "Del 1", "project_id": project_id}, headers=admin_headers).json()
    deliv_id = deliv["id"]

    # 6. Admin submits deliverable
    res = client.post(f"/api/v1/deliverables/{deliv_id}/submit", headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "submitted"

    # 7. Client approves deliverable
    res = client.post(f"/api/v1/deliverables/{deliv_id}/review", json={"status": "approved", "review_comments": "looks good"}, headers=client_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "approved"

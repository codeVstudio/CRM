def test_phase10_workflow(client):
    # Setup users
    admin_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    client_res = client.post("/api/v1/auth/register", json={"email": "client_f@test.com", "name": "Client F", "password": "pwd"})
    user_id = client_res.json()["id"]

    client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": ["Finance"]}, 
        headers=admin_headers
    )

    client_login = client.post("/api/v1/auth/login", data={"username": "client_f@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    client_headers = {"Authorization": f"Bearer {client_token}"}

    client.post("/api/v1/companies/", json={"name": "Company F"}, headers=client_headers)
    company_id = client.get("/api/v1/companies/me", headers=client_headers).json()["id"]

    # 1. Admin creates Proposal
    prop = client.post("/api/v1/proposals", json={"title": "Prop 1", "company_id": company_id}, headers=admin_headers).json()
    prop_id = prop["id"]

    # 2. Client accepts Proposal
    res = client.patch(f"/api/v1/proposals/{prop_id}", json={"status": "accepted"}, headers=client_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "accepted"

    # 3. Admin creates Contract
    cont = client.post("/api/v1/contracts", json={"title": "Cont 1", "company_id": company_id}, headers=admin_headers).json()
    cont_id = cont["id"]

    # 4. Client signs Contract
    res = client.patch(f"/api/v1/contracts/{cont_id}", json={"status": "signed"}, headers=client_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "signed"

    # 5. Admin creates Invoice
    inv = client.post("/api/v1/invoices", json={
        "invoice_number": "INV-001",
        "company_id": company_id,
        "total_amount": 500000 # $5000.00
    }, headers=admin_headers).json()
    inv_id = inv["id"]

    # 6. Admin creates Payment
    res = client.post("/api/v1/payments", json={
        "amount": 500000,
        "invoice_id": inv_id,
        "company_id": company_id
    }, headers=admin_headers)
    assert res.status_code == 200
    
    # 7. Check invoice status updated to paid
    res = client.get(f"/api/v1/invoices?company_id={company_id}", headers=client_headers)
    assert res.json()[0]["status"] == "paid"

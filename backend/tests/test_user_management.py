def test_admin_can_update_user_status_and_modules(client, db):
    # Register user
    reg_res = client.post("/api/v1/auth/register", json={"email": "client1@test.com", "name": "Client 1", "password": "pwd"})
    user_id = reg_res.json()["id"]

    # Admin login
    admin_login = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Activate and assign modules
    patch_res = client.patch(
        f"/api/v1/users/{user_id}", 
        json={"status": "active", "modules": ["Projects", "Messages"]}, 
        headers=headers
    )
    
    assert patch_res.status_code == 200
    data = patch_res.json()
    assert data["status"] == "active"
    assert "Projects" in data["modules"]
    
    # Try invalid module
    patch_invalid = client.patch(
        f"/api/v1/users/{user_id}", 
        json={"modules": ["FakeModule"]}, 
        headers=headers
    )
    assert patch_invalid.status_code == 422 # Pydantic validation error

def test_client_cannot_alter_own_status(client):
    # Register user
    client.post("/api/v1/auth/register", json={"email": "client2@test.com", "name": "Client 2", "password": "pwd"})
    
    # Client login
    client_login = client.post("/api/v1/auth/login", data={"username": "client2@test.com", "password": "pwd"})
    client_token = client_login.json()["access_token"]
    
    # Attempt to self-activate
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {client_token}"}).json()
    
    patch_res = client.patch(
        f"/api/v1/users/{me['id']}", 
        json={"status": "active", "is_admin": True}, 
        headers={"Authorization": f"Bearer {client_token}"}
    )
    
    assert patch_res.status_code == 403 # Only admin can access this endpoint

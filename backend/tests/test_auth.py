def test_public_registration_creates_non_admin(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "newuser@test.com", "name": "New User", "password": "password123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "newuser@test.com"
    assert data["is_admin"] is False
    assert data["status"] == "registered"

def test_login_and_jwt_validation(client):
    response = client.post(
        "/api/v1/auth/login",
        data={"username": "newuser@test.com", "password": "password123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    token = data["access_token"]
    
    # Test ME endpoint
    me_response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "newuser@test.com"

def test_unauthorized_api_returns_401(client):
    me_response = client.get("/api/v1/auth/me")
    assert me_response.status_code == 401
    assert me_response.json()["detail"] == "Not authenticated"

def test_ordinary_user_cannot_access_admin_endpoints(client):
    login_res = client.post("/api/v1/auth/login", data={"username": "newuser@test.com", "password": "password123"})
    token = login_res.json()["access_token"]
    
    users_res = client.get("/api/v1/users/", headers={"Authorization": f"Bearer {token}"})
    assert users_res.status_code == 403
    assert "privileges" in users_res.json()["detail"]

def test_admin_can_access_user_management(client):
    login_res = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    token = login_res.json()["access_token"]
    
    users_res = client.get("/api/v1/users/", headers={"Authorization": f"Bearer {token}"})
    assert users_res.status_code == 200
    assert len(users_res.json()) >= 2  # Admin + New User

def test_suspended_user_cannot_login(client, db):
    # Register baduser
    client.post("/api/v1/auth/register", json={"email": "baduser@test.com", "name": "Bad", "password": "pwd"})
    
    # Admin suspends baduser
    admin_login = client.post("/api/v1/auth/login", data={"username": "admin_test@test.com", "password": "password"})
    admin_token = admin_login.json()["access_token"]
    
    users = client.get("/api/v1/users/", headers={"Authorization": f"Bearer {admin_token}"}).json()
    baduser_id = next(u["id"] for u in users if u["email"] == "baduser@test.com")
    
    client.patch(f"/api/v1/users/{baduser_id}", json={"status": "suspended"}, headers={"Authorization": f"Bearer {admin_token}"})
    
    # Attempt login
    bad_login = client.post("/api/v1/auth/login", data={"username": "baduser@test.com", "password": "pwd"})
    assert bad_login.status_code == 400
    assert bad_login.json()["detail"] == "Inactive user"

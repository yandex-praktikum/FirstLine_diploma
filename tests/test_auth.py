from fastapi.testclient import TestClient

from tests.conftest import auth_headers_for


def test_register_creates_employee_and_allows_login(client: TestClient):
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "NewUser@Helpdesk.Example.Com",
            "full_name": "Иван Тестов",
            "password": "StrongPassword1",
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["email"] == "newuser@helpdesk.example.com"
    assert body["role"] == "employee"
    assert body["is_active"] is True
    assert "password" not in body
    assert "hashed_password" not in body

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "newuser@helpdesk.example.com", "password": "StrongPassword1"},
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["access_token"]

    me_resp = client.get(
        "/api/users/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "newuser@helpdesk.example.com"


def test_register_rejects_duplicate_email_and_extra_role(client: TestClient):
    extra_resp = client.post(
        "/api/auth/register",
        json={
            "email": "hacker@helpdesk.example.com",
            "full_name": "Хакер",
            "password": "StrongPassword1",
            "role": "admin",
        },
    )
    assert extra_resp.status_code == 422

    dup_resp = client.post(
        "/api/auth/register",
        json={
            "email": "employee@helpdesk.example.com",
            "full_name": "Дубликат",
            "password": "StrongPassword1",
        },
    )
    assert dup_resp.status_code == 409


def test_login_and_me_unauthorized_cases(client: TestClient):
    bad_pass = client.post(
        "/api/auth/login",
        json={"email": "employee@helpdesk.example.com", "password": "wrong"},
    )
    assert bad_pass.status_code == 401

    no_token = client.get("/api/users/me")
    assert no_token.status_code == 401

    bad_token = client.get("/api/users/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert bad_token.status_code == 401


def test_deactivated_user_rejected_on_login_and_existing_jwt(
    client: TestClient,
    admin_headers: dict[str, str],
):
    emp_headers = auth_headers_for(client, "employee@helpdesk.example.com", "Employee123!")
    emp_id = client.get("/api/users/me", headers=emp_headers).json()["id"]

    patch_resp = client.patch(
        f"/api/users/{emp_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["is_active"] is False

    # Ранее выданный JWT сразу перестаёт работать
    me_after = client.get("/api/users/me", headers=emp_headers)
    assert me_after.status_code == 401

    # Повторный вход также запрещён
    login_after = client.post(
        "/api/auth/login",
        json={"email": "employee@helpdesk.example.com", "password": "Employee123!"},
    )
    assert login_after.status_code == 401

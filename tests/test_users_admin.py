from fastapi.testclient import TestClient

from tests.conftest import auth_headers_for


def test_only_admin_can_manage_users(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
):
    assert client.get("/api/users", headers=employee_headers).status_code == 403
    assert client.get("/api/users", headers=agent_headers).status_code == 403

    list_resp = client.get("/api/users?role=agent", headers=admin_headers)
    assert list_resp.status_code == 200
    data = list_resp.json()
    assert data["count"] == 1
    assert data["results"][0]["role"] == "agent"


def test_admin_creates_and_updates_user_and_password(
    client: TestClient,
    admin_headers: dict[str, str],
):
    create_resp = client.post(
        "/api/users",
        headers=admin_headers,
        json={
            "email": "agent2@helpdesk.example.com",
            "full_name": "Сергей Второй",
            "password": "OldPassword1!",
            "role": "agent",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["role"] == "agent"

    # Дубликат email -> 409
    dup = client.post(
        "/api/users",
        headers=admin_headers,
        json={
            "email": "agent2@helpdesk.example.com",
            "full_name": "Дубль",
            "password": "OldPassword1!",
            "role": "employee",
        },
    )
    assert dup.status_code == 409

    # Обновляем роль, имя и пароль
    patch_resp = client.patch(
        f"/api/users/{created['id']}",
        headers=admin_headers,
        json={
            "full_name": "Сергей Админ",
            "role": "admin",
            "password": "NewPassword2!",
        },
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["role"] == "admin"
    assert patch_resp.json()["full_name"] == "Сергей Админ"

    new_headers = auth_headers_for(client, "agent2@helpdesk.example.com", "NewPassword2!")
    assert client.get("/api/users", headers=new_headers).status_code == 200


def test_admin_cannot_change_own_role_or_deactivate_self(
    client: TestClient,
    admin_headers: dict[str, str],
):
    admin_id = client.get("/api/users/me", headers=admin_headers).json()["id"]

    role_resp = client.patch(
        f"/api/users/{admin_id}",
        headers=admin_headers,
        json={"role": "agent"},
    )
    assert role_resp.status_code == 400

    deactivate_resp = client.patch(
        f"/api/users/{admin_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deactivate_resp.status_code == 400

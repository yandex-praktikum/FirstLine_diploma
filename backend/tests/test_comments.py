from fastapi.testclient import TestClient

from tests.conftest import auth_headers_for


def test_comments_lifecycle_closed_rules_and_cascade_delete(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    client.post(
        "/api/auth/register",
        json={
            "email": "other_emp@helpdesk.example.com",
            "full_name": "Другой Сотрудник",
            "password": "Password123!",
        },
    )
    other_emp_headers = auth_headers_for(client, "other_emp@helpdesk.example.com", "Password123!")

    ticket = client.post(
        "/api/tickets",
        headers=employee_headers,
        json={
            "title": "Проблема с почтой",
            "body": "Не приходят письма с вложениями",
            "category_id": categories_by_slug["access"]["id"],
        },
    ).json()

    # Чужой сотрудник не может комментировать -> 403
    assert (
        client.post(
            f"/api/tickets/{ticket['id']}/comments",
            headers=other_emp_headers,
            json={"body": "Я тут случайно"},
        ).status_code
        == 403
    )

    # Автор и агент могут комментировать
    c1 = client.post(
        f"/api/tickets/{ticket['id']}/comments",
        headers=employee_headers,
        json={"body": "Уточнение от автора"},
    )
    assert c1.status_code == 201
    c2 = client.post(
        f"/api/tickets/{ticket['id']}/comments",
        headers=agent_headers,
        json={"body": "Ответ первой линии"},
    )
    assert c2.status_code == 201

    detail = client.get(f"/api/tickets/{ticket['id']}", headers=employee_headers).json()
    assert detail["comments_count"] == 2
    assert len(detail["comments"]) == 2

    # Админ закрывает заявку
    client.patch(
        f"/api/tickets/{ticket['id']}",
        headers=admin_headers,
        json={"status": "closed"},
    )

    # В закрытой заявке сотрудник и агент получают 409, а админ может комментировать
    assert (
        client.post(
            f"/api/tickets/{ticket['id']}/comments",
            headers=employee_headers,
            json={"body": "Нельзя"},
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/tickets/{ticket['id']}/comments",
            headers=agent_headers,
            json={"body": "Тоже нельзя"},
        ).status_code
        == 409
    )
    c_admin = client.post(
        f"/api/tickets/{ticket['id']}/comments",
        headers=admin_headers,
        json={"body": "Служебная заметка админа"},
    )
    assert c_admin.status_code == 201

    # Удалить комментарий может только админ
    comment_id = c1.json()["id"]
    assert client.delete(f"/api/comments/{comment_id}", headers=agent_headers).status_code == 403
    assert client.delete(f"/api/comments/{comment_id}", headers=admin_headers).status_code == 204
    assert client.delete(f"/api/comments/{comment_id}", headers=admin_headers).status_code == 404

    # Удаление заявки каскадно удаляет оставшиеся комментарии
    assert client.delete(f"/api/tickets/{ticket['id']}", headers=admin_headers).status_code == 204
    assert client.delete(f"/api/comments/{c2.json()['id']}", headers=admin_headers).status_code == 404

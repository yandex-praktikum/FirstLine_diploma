from fastapi.testclient import TestClient


def test_categories_crud_and_permissions(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
):
    assert client.get("/api/categories").status_code == 401
    assert len(client.get("/api/categories", headers=employee_headers).json()) == 5

    assert (
        client.post(
            "/api/categories",
            headers=agent_headers,
            json={"slug": "printers", "title": "Принтеры"},
        ).status_code
        == 403
    )

    created = client.post(
        "/api/categories",
        headers=admin_headers,
        json={"slug": "printers", "title": "Принтеры"},
    )
    assert created.status_code == 201
    cat_id = created.json()["id"]

    # Дубликат slug -> 409
    dup = client.post(
        "/api/categories",
        headers=admin_headers,
        json={"slug": "printers", "title": "Ещё принтеры"},
    )
    assert dup.status_code == 409

    # Попытка поменять slug -> 422
    bad_patch = client.patch(
        f"/api/categories/{cat_id}",
        headers=admin_headers,
        json={"slug": "newslug", "title": "МФУ"},
    )
    assert bad_patch.status_code == 422

    # Переименование title -> 200
    renamed = client.patch(
        f"/api/categories/{cat_id}",
        headers=admin_headers,
        json={"title": "Принтеры и МФУ"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["slug"] == "printers"
    assert renamed.json()["title"] == "Принтеры и МФУ"

    # Удаление пустой категории -> 204
    deleted = client.delete(f"/api/categories/{cat_id}", headers=admin_headers)
    assert deleted.status_code == 204


def test_cannot_delete_category_with_tickets(
    client: TestClient,
    employee_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    network_id = categories_by_slug["network"]["id"]
    ticket_resp = client.post(
        "/api/tickets",
        headers=employee_headers,
        json={
            "title": "Не работает VPN",
            "body": "Ошибка при подключении из дома",
            "category_id": network_id,
        },
    )
    assert ticket_resp.status_code == 201

    del_resp = client.delete(f"/api/categories/{network_id}", headers=admin_headers)
    assert del_resp.status_code == 409

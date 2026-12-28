from fastapi.testclient import TestClient

from tests.conftest import auth_headers_for


def _create_ticket(
    client: TestClient,
    headers: dict[str, str],
    category_id: int,
    title: str = "Тестовая заявка",
    body: str = "Подробное описание проблемы",
) -> dict:
    resp = client.post(
        "/api/tickets",
        headers=headers,
        json={"title": title, "body": body, "category_id": category_id},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_employee_isolation_and_new_only_editing(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    # Регистрируем второго сотрудника
    client.post(
        "/api/auth/register",
        json={
            "email": "emp2@helpdesk.example.com",
            "full_name": "Олег Второй",
            "password": "Password123!",
        },
    )
    emp2_headers = auth_headers_for(client, "emp2@helpdesk.example.com", "Password123!")

    t1 = _create_ticket(client, employee_headers, categories_by_slug["network"]["id"], "Заявка 1")
    t2 = _create_ticket(client, emp2_headers, categories_by_slug["hardware"]["id"], "Заявка 2")

    # Каждый сотрудник видит только свои заявки
    list_emp1 = client.get("/api/tickets", headers=employee_headers).json()
    assert [t["id"] for t in list_emp1["results"]] == [t1["id"]]

    # Чужая карточка -> 403
    assert client.get(f"/api/tickets/{t2['id']}", headers=employee_headers).status_code == 403
    assert (
        client.patch(
            f"/api/tickets/{t2['id']}",
            headers=employee_headers,
            json={"title": "Чужая правка"},
        ).status_code
        == 403
    )

    # Свою заявку в new можно править (title, body, category_id)
    updated = client.patch(
        f"/api/tickets/{t1['id']}",
        headers=employee_headers,
        json={
            "title": "Обновлённый заголовок",
            "category_id": categories_by_slug["access"]["id"],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Обновлённый заголовок"
    assert updated.json()["category"]["slug"] == "access"

    # Но менять статус или исполнителя сотруднику нельзя -> 403
    assert (
        client.patch(
            f"/api/tickets/{t1['id']}",
            headers=employee_headers,
            json={"status": "closed"},
        ).status_code
        == 403
    )

    # Как только агент взял заявку, сотрудник не может править её -> 409
    agent_id = client.get("/api/users/me", headers=agent_headers).json()["id"]
    take = client.patch(
        f"/api/tickets/{t1['id']}",
        headers=agent_headers,
        json={"assignee_id": agent_id},
    )
    assert take.status_code == 200
    assert take.json()["status"] == "in_progress"

    assert (
        client.patch(
            f"/api/tickets/{t1['id']}",
            headers=employee_headers,
            json={"title": "Поздняя правка"},
        ).status_code
        == 409
    )


def test_agent_workflow_scopes_and_hijack_protection(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    # Создаём второго агента
    agent2_resp = client.post(
        "/api/users",
        headers=admin_headers,
        json={
            "email": "agent2@helpdesk.example.com",
            "full_name": "Агент Два",
            "password": "Password123!",
            "role": "agent",
        },
    )
    agent2_id = agent2_resp.json()["id"]
    agent2_headers = auth_headers_for(client, "agent2@helpdesk.example.com", "Password123!")

    agent1_id = client.get("/api/users/me", headers=agent_headers).json()["id"]
    t = _create_ticket(client, employee_headers, categories_by_slug["software"]["id"], "Падает Excel")

    # Агент не может править текст заявки -> 403
    assert (
        client.patch(
            f"/api/tickets/{t['id']}",
            headers=agent_headers,
            json={"title": "Другой заголовок"},
        ).status_code
        == 403
    )

    # Недопустимый прыжок new -> closed -> 409
    assert (
        client.patch(
            f"/api/tickets/{t['id']}",
            headers=agent_headers,
            json={"status": "closed"},
        ).status_code
        == 409
    )

    # Агент 1 берёт свободную заявку -> автоматически in_progress
    taken = client.patch(
        f"/api/tickets/{t['id']}",
        headers=agent_headers,
        json={"assignee_id": agent1_id},
    )
    assert taken.status_code == 200
    assert taken.json()["assignee"]["id"] == agent1_id
    assert taken.json()["status"] == "in_progress"

    # Агент 2 не может перехватить заявку агента 1 -> 409
    hijack = client.patch(
        f"/api/tickets/{t['id']}",
        headers=agent2_headers,
        json={"assignee_id": agent2_id},
    )
    assert hijack.status_code == 409

    # Проверка scope для агента 2: в queue и mine пусто, в all есть
    assert client.get("/api/tickets", headers=agent2_headers).json()["count"] == 0
    assert client.get("/api/tickets?scope=mine", headers=agent2_headers).json()["count"] == 0
    assert client.get("/api/tickets?scope=all", headers=agent2_headers).json()["count"] == 1

    # Переходы in_progress -> resolved -> in_progress -> resolved -> closed
    for next_status in ("resolved", "in_progress", "resolved", "closed"):
        res = client.patch(
            f"/api/tickets/{t['id']}",
            headers=agent_headers,
            json={"status": next_status},
        )
        assert res.status_code == 200
        assert res.json()["status"] == next_status

    # Из closed агент больше не может менять заявку -> 409
    assert (
        client.patch(
            f"/api/tickets/{t['id']}",
            headers=agent_headers,
            json={"status": "in_progress"},
        ).status_code
        == 409
    )


def test_admin_full_control_reopen_reassign_and_delete(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    emp_id = client.get("/api/users/me", headers=employee_headers).json()["id"]
    agent_id = client.get("/api/users/me", headers=agent_headers).json()["id"]
    admin_id = client.get("/api/users/me", headers=admin_headers).json()["id"]

    # Создавать заявки может любой авторизованный пользователь, а не только сотрудник
    agent_ticket = _create_ticket(
        client, agent_headers, categories_by_slug["network"]["id"], "Заявка от агента"
    )
    assert agent_ticket["author"]["id"] == agent_id
    admin_ticket = _create_ticket(
        client, admin_headers, categories_by_slug["access"]["id"], "Заявка от админа"
    )
    assert admin_ticket["author"]["id"] == admin_id

    t = _create_ticket(client, employee_headers, categories_by_slug["hardware"]["id"], "Шумит ноутбук")

    # Админ сразу закрывает, правит текст и назначает агента
    closed = client.patch(
        f"/api/tickets/{t['id']}",
        headers=admin_headers,
        json={
            "title": "Исправленный заголовок админом",
            "status": "closed",
            "assignee_id": agent_id,
        },
    )
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed"
    assert closed.json()["assignee"]["id"] == agent_id

    # Админ переоткрывает закрытую заявку и снимает исполнителя
    reopened = client.patch(
        f"/api/tickets/{t['id']}",
        headers=admin_headers,
        json={"status": "in_progress", "assignee_id": None},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["assignee"] is None

    # Нельзя назначить сотрудника исполнителем -> 400
    bad_assignee = client.patch(
        f"/api/tickets/{t['id']}",
        headers=admin_headers,
        json={"assignee_id": emp_id},
    )
    assert bad_assignee.status_code == 400

    # Удалить заявку может только админ
    assert client.delete(f"/api/tickets/{t['id']}", headers=agent_headers).status_code == 403
    assert client.delete(f"/api/tickets/{t['id']}", headers=admin_headers).status_code == 204
    assert client.get(f"/api/tickets/{t['id']}", headers=admin_headers).status_code == 404


def test_tickets_pagination_sorting_and_filters(
    client: TestClient,
    employee_headers: dict[str, str],
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    t1 = _create_ticket(
        client, employee_headers, categories_by_slug["network"]["id"], "Заявка 1 (сеть)"
    )
    t2 = _create_ticket(
        client, employee_headers, categories_by_slug["software"]["id"], "Заявка 2 (программы)"
    )
    t3 = _create_ticket(
        client, employee_headers, categories_by_slug["network"]["id"], "Заявка 3 (сеть)"
    )

    # Переводим t2 в in_progress и добавляем комментарий к t3
    agent_id = client.get("/api/users/me", headers=agent_headers).json()["id"]
    assert (
        client.patch(
            f"/api/tickets/{t2['id']}",
            headers=agent_headers,
            json={"assignee_id": agent_id},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/tickets/{t3['id']}/comments",
            headers=employee_headers,
            json={"body": "Уточнение по заявке 3"},
        ).status_code
        == 201
    )

    # Пагинация и сортировка от новых к старым + comments_count
    page1 = client.get("/api/tickets?page=1&limit=2", headers=admin_headers)
    assert page1.status_code == 200
    p1 = page1.json()
    assert p1["count"] == 3
    assert p1["page"] == 1
    assert p1["limit"] == 2
    assert [item["id"] for item in p1["results"]] == [t3["id"], t2["id"]]
    assert p1["results"][0]["comments_count"] == 1
    assert p1["results"][1]["comments_count"] == 0

    page2 = client.get("/api/tickets?page=2&limit=2", headers=admin_headers).json()
    assert [item["id"] for item in page2["results"]] == [t1["id"]]

    # Фильтр по category (slug)
    net_only = client.get("/api/tickets?category=network", headers=admin_headers).json()
    assert net_only["count"] == 2
    assert [item["id"] for item in net_only["results"]] == [t3["id"], t1["id"]]

    # Фильтр по status
    in_prog = client.get("/api/tickets?status=in_progress", headers=admin_headers).json()
    assert in_prog["count"] == 1
    assert in_prog["results"][0]["id"] == t2["id"]

    # Комбинированный фильтр status + category
    combo = client.get(
        "/api/tickets?status=new&category=software",
        headers=admin_headers,
    ).json()
    assert combo["count"] == 0
    assert combo["results"] == []

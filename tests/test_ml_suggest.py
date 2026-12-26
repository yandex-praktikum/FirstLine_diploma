import pytest
from fastapi.testclient import TestClient


def test_suggest_requires_auth_and_non_empty_text(
    client: TestClient,
    employee_headers: dict[str, str],
):
    assert (
        client.post(
            "/api/tickets/suggest-category",
            json={"title": "VPN", "body": ""},
        ).status_code
        == 401
    )

    empty_resp = client.post(
        "/api/tickets/suggest-category",
        headers=employee_headers,
        json={"title": "   ", "body": "\n\t "},
    )
    assert empty_resp.status_code == 400


@pytest.mark.parametrize(
    ("title", "expected_slug"),
    [
        ("Не подключается VPN из дома", "network"),
        ("Забыл пароль от почты", "access"),
        ("Не включается ноутбук", "hardware"),
        ("Не запускается Excel", "software"),
    ],
)
def test_suggest_category_acceptance_phrases(
    client: TestClient,
    employee_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
    title: str,
    expected_slug: str,
):
    resp = client.post(
        "/api/tickets/suggest-category",
        headers=employee_headers,
        json={"title": title, "body": ""},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["slug"] == expected_slug
    assert data["title"] == categories_by_slug[expected_slug]["title"]
    assert 0.0 <= data["confidence"] <= 1.0


def test_suggest_handles_ambiguous_phrase_and_deleted_category(
    client: TestClient,
    employee_headers: dict[str, str],
    admin_headers: dict[str, str],
    categories_by_slug: dict[str, dict],
):
    ambiguous = client.post(
        "/api/tickets/suggest-category",
        headers=employee_headers,
        json={"title": "помогите", "body": ""},
    )
    assert ambiguous.status_code == 200
    assert ambiguous.json()["slug"] in categories_by_slug

    # Админ удаляет пустую категорию hardware -> suggest не падает с 500 и не возвращает удалённый slug
    hw_id = categories_by_slug["hardware"]["id"]
    assert client.delete(f"/api/categories/{hw_id}", headers=admin_headers).status_code == 204

    after_delete = client.post(
        "/api/tickets/suggest-category",
        headers=employee_headers,
        json={"title": "Не включается ноутбук", "body": ""},
    )
    assert after_delete.status_code == 200
    assert after_delete.json()["slug"] != "hardware"
    assert after_delete.json()["slug"] in categories_by_slug

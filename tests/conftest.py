import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

_TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="helpdesk_pytest_"))
_TEST_DB_PATH = _TEST_TMP_DIR / "test.db"
_TEST_MODEL_PATH = _TEST_TMP_DIR / "model.json"
_BACKEND_ROOT = Path(__file__).resolve().parent.parent


def _resolve_data_dir() -> Path:
    candidates = (
        _BACKEND_ROOT / "data",
        Path("/app/data"),
        _BACKEND_ROOT.parent / "data",
    )
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return candidates[0]


_DATA_DIR = _resolve_data_dir()

os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH.as_posix()}"
os.environ["MODEL_PATH"] = str(_TEST_MODEL_PATH)
os.environ["DATA_DIR"] = str(_DATA_DIR)
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-32bytes!!"
os.environ["LOAD_SEED"] = "0"

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.ml.category import model_cache  # noqa: E402
from app.ml.train import train_and_save  # noqa: E402
from app.seed import DEMO_USERS, seed_all  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def trained_test_model() -> Path:
    model_path = train_and_save(
        data_path=_DATA_DIR / "train_tickets.json",
        model_path=_TEST_MODEL_PATH,
    )
    model_cache.clear()
    return model_path


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_all(db, with_tickets=False, data_dir=_DATA_DIR)
    yield


@pytest.fixture()
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


def auth_headers_for(client: TestClient, email: str, password: str) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def employee_headers(client: TestClient) -> dict[str, str]:
    user = next(u for u in DEMO_USERS if u["role"] == "employee")
    return auth_headers_for(client, user["email"], user["password"])


@pytest.fixture()
def agent_headers(client: TestClient) -> dict[str, str]:
    user = next(u for u in DEMO_USERS if u["role"] == "agent")
    return auth_headers_for(client, user["email"], user["password"])


@pytest.fixture()
def admin_headers(client: TestClient) -> dict[str, str]:
    user = next(u for u in DEMO_USERS if u["role"] == "admin")
    return auth_headers_for(client, user["email"], user["password"])


@pytest.fixture()
def categories_by_slug(client: TestClient, employee_headers: dict[str, str]) -> dict[str, dict]:
    resp = client.get("/api/categories", headers=employee_headers)
    assert resp.status_code == 200
    return {item["slug"]: item for item in resp.json()}

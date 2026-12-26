import os
from pathlib import Path

from pydantic import BaseModel

BACKEND_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = (
    BACKEND_ROOT / "data"
    if (BACKEND_ROOT / "data").exists()
    else BACKEND_ROOT.parent / "data"
)


class Settings(BaseModel):
    database_url: str = "sqlite:////app/helpdesk.db"
    secret_key: str = "dev-secret-change-me-in-production-32bytes"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    data_dir: Path = DEFAULT_DATA_DIR
    model_path: Path = BACKEND_ROOT / "artifacts" / "model.json"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8082"


def _load_settings() -> Settings:
    values: dict[str, object] = {}
    if database_url := os.environ.get("DATABASE_URL"):
        values["database_url"] = database_url
    if secret_key := os.environ.get("SECRET_KEY"):
        values["secret_key"] = secret_key
    if algorithm := os.environ.get("JWT_ALGORITHM"):
        values["jwt_algorithm"] = algorithm
    if minutes := os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES"):
        values["access_token_expire_minutes"] = int(minutes)
    if data_dir := os.environ.get("DATA_DIR"):
        values["data_dir"] = Path(data_dir)
    if model_path := os.environ.get("MODEL_PATH"):
        values["model_path"] = Path(model_path)
    if cors_origins := os.environ.get("CORS_ORIGINS"):
        values["cors_origins"] = cors_origins
    return Settings(**values)


settings = _load_settings()

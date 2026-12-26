# Что сделать в стартере платформы

Проверяющий образ ставит только пакеты из `requirements.txt` в корне. Файл совпадает с `../image/requirements.txt`. Свои зависимости не добавляйте: в прогоне не будет PyJWT, pwdlib, Alembic, psycopg, pydantic-settings, email-validator, scikit-learn и joblib.

Корень, который попадает в `/app`:

- `requirements.txt` не меняйте.
- `main.py` уже реэкспортирует `app`. Не удаляйте его: образ запускает `uvicorn main:app` на порту 3000.
- `app/config.py` и `app/database.py` уже читают окружение и включают `PRAGMA foreign_keys=ON` для SQLite.
- `data/` и `tests/` — контракт. Тесты не переписывайте.

Схема базы создаётся вызовом `Base.metadata.create_all`, не миграцией. Пароль — `hashlib.scrypt`. Токен — HS256 на `hmac`, поля `sub`, `iat`, `exp`. Почта проверяется своим валидатором, не `EmailStr`.

- [ ] Модели `User`, `Category`, `Ticket`, `Comment`.
- [ ] `app/security.py`: `hash_password`, `verify_password`, `create_access_token`, `decode_access_token`.
- [ ] `app/deps.py`: `get_current_user` (смотрит `is_active` в базе) и `require_admin`.
- [ ] Схемы запросов и ответов. Лишние поля во входе отвергаются.
- [ ] `app/seed.py`: идемпотентный `seed_all`. Список `DEMO_USERS` уже задан.
- [ ] Роутеры регистрации, входа, заявок, комментариев, категорий и кабинета админа.
- [ ] Подключить роутеры и lifespan в `app/main.py`: `create_all`, сид при `LOAD_SEED=1`, загрузка модели. `GET /api/health` оставьте.
- [ ] `app/ml/train.py` и `app/ml/category.py`: наивный Байес по символьным n-граммам 3–5, файл `model.json`.
- [ ] `pytest -q` из этого каталога зелёный. Пустой стартер падает на `NotImplementedError` — так и задумано.

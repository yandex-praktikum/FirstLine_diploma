# Первая линия — стартовый репозиторий диплома

Дипломный проект **«Первая линия»** — REST API внутренней службы поддержки на **FastAPI** с тремя ролями (сотрудник, агент, администратор) и ML-подсказкой категории заявки.

Вы пишете **только бэкенд** в папке `backend/`. Папку `frontend/` **не редактируйте**.

Работайте в `backend/`. Фронтенд, Nginx и оба файла Compose уже настроены. Сверяйте пути, поля и коды ответа с [OpenAPI](docs/openapi-schema.yml). Если текст урока расходится со схемой, следуйте схеме.

## Как сдать диплом

1. Проверьте проект локально и отправьте решение на автотесты платформы.
2. Когда все проверки пройдут, отдельно отправьте эту же версию на ревью через платформу. После доработок повторите оба шага.

Диплом сдан, когда ревьюер принял работу.

---

## Что уже готово и что предстоит сделать

| Готово в репозитории | Делаете вы |
|---|---|
| `frontend/` — запечатанный SPA «Первая линия» | FastAPI-приложение в `backend/app/` |
| `docs/openapi-schema.yml` — контракт API | модели SQLAlchemy 2 и миграции Alembic |
| `backend/tests/` — контрактные тесты `pytest` | регистрация, JWT (`PyJWT`), `pwdlib[bcrypt]`, `Depends` |
| `requests.http` — ручные сценарии запросов | заявки, комментарии, статусы, кабинет админа |
| `data/` — категории, обучающая выборка ML и seed-заявки | скрипт `python -m app.seed` |
| `backend/app/ml/train.py` и `category.py` — заготовки с TODO | классификатор `scikit-learn` и эндпоинт `suggest-category` |
| `infra/` + compose-файлы | `backend/Dockerfile`, `backend/entrypoint.sh`, `backend/requirements.txt` |

---

## Быстрый старт: превью интерфейса и OpenAPI

Без написанного бэкенда можно поднять готовый интерфейс и документацию на порту **8082**:

```bash
docker compose -f docker-compose.preview.yml up --build
```

Откройте:
- Интерфейс: http://localhost:8082
- Документация OpenAPI (Redoc): http://localhost:8082/api/docs/

В режиме превью запросы к данным возвращают `503` — это ожидаемо, пока бэкенд не реализован.

---

## Стек бэкенда

- Python **3.14**
- **FastAPI** + Pydantic v2
- **SQLAlchemy 2** (синхронный движок и сессии) + **Alembic** + PostgreSQL 16 (`psycopg[binary]`)
- **PyJWT** (Bearer JWT) + **pwdlib[bcrypt]** (хеширование паролей)
- **scikit-learn==1.9.1** + **joblib** — классификация категории заявки

Базовые зависимости перечислены в [`backend/requirements.example.txt`](backend/requirements.example.txt). Для запуска ML-скрипта дополнительно установите `scikit-learn==1.9.1` и `joblib`. При подготовке `backend/requirements.txt` добавьте зависимости вашей реализации, включая Alembic, драйвер PostgreSQL и библиотеки авторизации.

## Проверка ML

Из корня репозитория:

```powershell
python scripts/ml_spike.py
```

Скрипт печатает accuracy и macro-F1 на 4-fold StratifiedKFold, `classification_report`, `confusion_matrix`, уверенность на контрольных фразах и медианное время предсказания. Для эксперимента ориентируйтесь на 0.55 по обеим метрикам. Скрипт обучает свою модель. Ваш API проверяют отдельно.

---

## Точки входа для автотестов

Чтобы готовые тесты в `backend/tests/` запустились против вашего бэкенда без правок, сохраните имена модулей и сигнатуры:

- `app.main:app` — экземпляр `FastAPI` с параметрами `docs_url="/api/swagger"`, `redoc_url=None`, `openapi_url="/api/openapi.json"` и служебным маршрутом `GET /api/health` → `{"status": "ok"}`
- `app.database:Base`, `app.database:SessionLocal`, `app.database:engine` (для SQLite включить `PRAGMA foreign_keys=ON`)
- `app.seed:DEMO_USERS` — список словарей с ключами `email`, `full_name`, `password`, `role`
- `app.seed:seed_all(db, *, with_tickets: bool = True, data_dir: Path | None = None)` — идемпотентная загрузка категорий, `DEMO_USERS` и (при `with_tickets=True`) стартовых заявок
- `app.ml.train:train_and_save(data_path: Path | None = None, model_path: Path | None = None) -> Path`
- `app.ml.category:model_cache` (с методом `.clear()`) и `app.ml.category:predict_category(text, allowed_slugs, *, model_path=None, data_path=None)`

Настройки должны читаться из переменных окружения `DATABASE_URL`, `SECRET_KEY`, `DATA_DIR`, `MODEL_PATH`. Порог показа подсказки задаётся на фронтенде через `VITE_SUGGEST_THRESHOLD` (по умолчанию `0.4`); бэкенд всегда возвращает лучшую категорию.

После урока 5 запустите тесты из `backend/`. До реализации `train_and_save` общая фикстура останавливает прогон. В уроках 3 и 4 проверяйте запросы через Swagger.

```powershell
pytest -v
```

---

## Демо-учётные записи (seed)

Скрипт `python -m app.seed` должен идемпотентно создавать 5 базовых категорий из `data/categories.json`, три учётные записи и стартовые заявки из `data/seed_tickets.json`:

| Роль | Email | Пароль |
|---|---|---|
| `employee` | `employee@helpdesk.example.com` | `Employee123!` |
| `agent` | `agent@helpdesk.example.com` | `Agent123!` |
| `admin` | `admin@helpdesk.example.com` | `Admin123!` |

---

## Полная сборка через Docker Compose

Когда бэкенд готов:

1. Скопируйте шаблоны в `backend/`:
   - `requirements.example.txt` → `requirements.txt`
   - `Dockerfile.example` → `Dockerfile`
   - `entrypoint.sh.example` → `entrypoint.sh`
2. Остановите превью командой `docker compose -f docker-compose.preview.yml down`. Затем запустите полный стек из корня проекта.

```bash
docker compose up --build
```

Откройте http://localhost:8082, Redoc на http://localhost:8082/api/docs/ и живой Swagger UI на http://localhost:8082/api/swagger/.

Файл `.env` не обязателен (в `docker-compose.yml` заданы значения по умолчанию для локального запуска). Для продакшна скопируйте `.env.example` → `.env` и замените `SECRET_KEY` и пароли. Не коммитьте `.env` и `model.joblib`.

## Где открыть спецификацию

В превью и полной сборке откройте [Redoc](http://localhost:8082/api/docs/) или [скачайте YAML](http://localhost:8082/api/schema.yml). Если Redoc не загрузился, откройте [локальный файл](docs/openapi-schema.yml).

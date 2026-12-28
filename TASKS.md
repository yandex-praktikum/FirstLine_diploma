# План работ на 2 недели — «Первая линия»

Переносите задачи в выполненные по мере прохождения автотестов.

## Неделя 1: фундамент, БД и аутентификация

- [ ] Запустить превью (`docker compose -f docker-compose.preview.yml up --build`) и изучить UI + `/api/docs/`.
- [ ] Создать виртуальное окружение Python 3.14, скопировать `requirements.example.txt` → `requirements.txt` и установить зависимости.
- [ ] Настроить `app/config.py` (env-переменные `DATABASE_URL`, `SECRET_KEY`, `DATA_DIR`, `MODEL_PATH`) и `app/database.py` (с `PRAGMA foreign_keys=ON` для SQLite).
- [ ] Описать модели `User`, `Category`, `Ticket`, `Comment` в `app/models.py` и сделать чистую миграцию Alembic (`alembic upgrade head`).
- [ ] Реализовать хеширование паролей (`pwdlib[bcrypt]`) и JWT (`PyJWT`) в `app/security.py`, а также зависимости `get_current_user` (с проверкой `is_active` в БД) и `require_admin` в `app/deps.py`.
- [ ] Написать эндпоинты `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/users/me` и скрипт `python -m app.seed`.
- [ ] Проверить регистрацию, вход и профиль через Swagger по примерам `tests/test_auth.py`. Общая фикстура pytest требует обучения модели из урока 5.

## Неделя 2, часть 1: очередь заявок, комментарии и кабинет админа

- [ ] Реализовать `GET /api/categories` и админские `POST`, `PATCH` (только `title`), `DELETE` (с защитой `409` при наличии заявок). Проверить через Swagger по примерам `tests/test_categories.py`.
- [ ] Реализовать `GET /api/users`, `POST /api/users`, `PATCH /api/users/{id}` (с запретом на смену своей роли и самоотключение → `400`). Проверить через Swagger по примерам `tests/test_users_admin.py`.
- [ ] Реализовать `POST /api/tickets`, `GET /api/tickets` (пагинация, фильтры `status`/`category`, `scope` для агента и админа, изоляция сотрудника), `GET /api/tickets/{id}`.
- [ ] Реализовать `PATCH /api/tickets/{id}` для всех трёх ролей (переходы статусов, взятие свободной заявки агентом, защита от перехвата `409`, полные права админа) и `DELETE /api/tickets/{id}`. Проверить через Swagger по примерам `tests/test_tickets.py`.
- [ ] Реализовать `POST /api/tickets/{id}/comments` (запрет `409` в закрытой заявке для сотрудника и агента) и `DELETE /api/comments/{id}`. Проверить через Swagger по примерам `tests/test_comments.py`.

## Неделя 2, часть 2: ML, Docker и сдача

- [ ] Пройти урок 5 и реализовать `app/ml/train.py` и `app/ml/category.py` (`TfidfVectorizer(char_wb)` + `LogisticRegression` + кэш модели).
- [ ] Запустить `python scripts/ml_spike.py` и сравнить результаты эксперимента с ориентиром 0.55 по обеим метрикам.
- [ ] Подключить `POST /api/tickets/suggest-category` с фильтрацией по существующим категориям в БД и проверкой пустого входа (`400`). Прогнать `pytest tests/test_ml_suggest.py`.
- [ ] Прогнать весь набор `pytest -v` — все тесты зелёные.
- [ ] Проверить живой сценарий в браузере и по `requests.http` за сотрудника, агента и админа.
- [ ] Скопировать `Dockerfile.example` и `entrypoint.sh.example`, остановить превью командой `docker compose -f docker-compose.preview.yml down` и запустить `docker compose up --build` на порту 8082.
- [ ] Выложить проект на учебную ВМ, почистить репозиторий от `.env`/`.venv`/`*.joblib`/`*.db` и оформить `README.md`.

## Сдача на платформе

- [ ] Пройти все автотесты платформы.
- [ ] Отправить проверенную версию на ревью. После доработок повторить оба шага.

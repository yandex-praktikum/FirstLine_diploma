"""Сид категорий, демо-учёток и стартовых заявок.

Учётки ниже — часть контракта. Пароли в базе храните только как хеш
из app.security.hash_password, не открытым текстом.
"""

from pathlib import Path

from sqlalchemy.orm import Session

DEMO_USERS = [
    {
        "email": "employee@helpdesk.example.com",
        "full_name": "Анна Смирнова",
        "password": "Employee123!",
        "role": "employee",
    },
    {
        "email": "agent@helpdesk.example.com",
        "full_name": "Дмитрий Орлов",
        "password": "Agent123!",
        "role": "agent",
    },
    {
        "email": "admin@helpdesk.example.com",
        "full_name": "Елена Волкова",
        "password": "Admin123!",
        "role": "admin",
    },
]


def seed_all(db: Session, *, with_tickets: bool = True, data_dir: Path | None = None) -> None:
    """Идемпотентно загрузить категории, DEMO_USERS и при with_tickets заявки из data/.

    Повторный вызов не создаёт дубликаты email и slug.
    Если заявки уже есть, второй раз их не добавляйте.
    """
    raise NotImplementedError("Реализуйте seed_all().")

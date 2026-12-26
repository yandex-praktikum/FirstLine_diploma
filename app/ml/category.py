"""Предсказание категории заявки загруженной моделью."""

from pathlib import Path


class ModelUnavailableError(RuntimeError):
    """Модель не найдена и не может быть обучена, либо в базе нет категорий."""


class _ModelCache:
    """Держит разобранный JSON модели в памяти процесса."""

    def clear(self) -> None:
        """Сбросить кэш. Этот метод вызывают тесты."""
        raise NotImplementedError("Реализуйте очистку кэша модели.")


model_cache = _ModelCache()


def predict_category(
    text: str,
    allowed_slugs: set[str],
    *,
    model_path: Path | None = None,
    data_path: Path | None = None,
) -> tuple[str, float]:
    """Вернуть (slug, confidence) — лучшую категорию среди allowed_slugs.

    Модель не переобучайте на каждый вызов: берите её из model_cache.
    Если файла модели нет, обучите его через train_and_save из data/train_tickets.json.
    Если ни один класс модели не входит в allowed_slugs, верните первый slug
    из отсортированного allowed_slugs и уверенность 0.0.
    confidence — число от 0.0 до 1.0.
    Пустой allowed_slugs — ModelUnavailableError.
    """
    raise NotImplementedError("Реализуйте predict_category().")

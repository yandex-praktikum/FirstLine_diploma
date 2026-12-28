"""Заготовка модуля предсказания категории заявки.

Подробный разбор — в уроке 5 («Машинное обучение с нуля»).
"""

from pathlib import Path


class ModelUnavailableError(RuntimeError):
    """Исключение, когда модель недоступна или в БД нет категорий."""


class _ModelCache:
    """Кэш загруженного пайплайна в памяти процесса (чтобы не читать файл на каждый запрос)."""

    def clear(self) -> None:
        """Сбросить кэш (используется в тестах)."""
        raise NotImplementedError("Реализуйте кэш модели по уроку 5.")


model_cache = _ModelCache()


def predict_category(
    text: str,
    allowed_slugs: set[str],
    *,
    model_path: Path | None = None,
    data_path: Path | None = None,
) -> tuple[str, float]:
    """Предсказать категорию для текста заявки.

    Требования:
    - Использовать обученный Pipeline (joblib) из кэша, не переобучая модель на каждый запрос.
    - Вычислить вероятности классов через predict_proba([text])[0].
    - Выбрать класс с наибольшей вероятностью среди `allowed_slugs` (существующих категорий в БД).
    - Если ни один из обученных классов не входит в `allowed_slugs`, вернуть первый slug
      из отсортированного `allowed_slugs` с уверенностью 0.0.
    - Вернуть кортеж `(slug, confidence)`, где `0.0 <= confidence <= 1.0`.
    """
    raise NotImplementedError("Реализуйте predict_category() по уроку 5.")

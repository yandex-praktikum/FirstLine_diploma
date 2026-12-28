"""Заготовка скрипта обучения ML-классификатора категорий.

Запуск из папки backend/:
    python -m app.ml.train

Подробный разбор алгоритма и шагов — в уроке 5 («Машинное обучение с нуля»).
"""

from pathlib import Path

from sklearn.pipeline import Pipeline


def build_pipeline() -> Pipeline:
    """Собрать Pipeline из TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 5))
    и LogisticRegression(random_state=42, C=5.0, max_iter=1000).
    """
    raise NotImplementedError("Реализуйте build_pipeline() по уроку 5.")


def train_and_save(
    data_path: Path | None = None,
    model_path: Path | None = None,
) -> Path:
    """Прочитать data/train_tickets.json, обучить пайплайн и сохранить его через joblib.

    Параметры:
        data_path: путь к train_tickets.json (если None — брать из настроек DATA_DIR).
        model_path: куда сохранить model.joblib (если None — брать из настроек MODEL_PATH).

    Возвращает:
        Path к сохранённому файлу модели.
    """
    raise NotImplementedError("Реализуйте train_and_save() по уроку 5.")


if __name__ == "__main__":
    saved = train_and_save()
    print(f"Модель обучена и сохранена: {saved}")

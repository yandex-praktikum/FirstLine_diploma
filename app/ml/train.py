"""Обучение классификатора категорий.

В образе нет scikit-learn и joblib. Модель — мультиномиальный наивный Байес
по символьным n-граммам длины 3–5 (у слова по краям пробелы, как char_wb).
Сохраняйте её в JSON, не в joblib.

Запуск из корня решения:
    python -m app.ml.train
"""

from pathlib import Path


def train_and_save(
    data_path: Path | None = None,
    model_path: Path | None = None,
) -> Path:
    """Прочитать train_tickets.json, обучить модель и записать model.json.

    data_path: файл выборки, иначе settings.data_dir / "train_tickets.json".
    model_path: куда сохранить JSON, иначе settings.model_path.
    Возвращает путь к записанному файлу.
    """
    raise NotImplementedError("Реализуйте train_and_save().")


if __name__ == "__main__":
    saved = train_and_save()
    print(f"Модель обучена и сохранена: {saved}")

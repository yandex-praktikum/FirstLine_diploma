"""Воспроизводимый замер качества ML-подсказки категории.

Запуск из папки starter/:

    python scripts/ml_spike.py

Скрипт печатает:
- версии Python и scikit-learn;
- accuracy и macro-F1 на 4-fold StratifiedKFold;
- classification_report и confusion matrix;
- уверенность модели на контрольных фразах;
- медианное время предсказания;
- сколько фраз прошло бы порог UI при разных значениях.
"""

from __future__ import annotations

import json
import statistics
import sys
import time
from pathlib import Path

import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, cross_val_score
from sklearn.pipeline import Pipeline

RANDOM_STATE = 42
N_SPLITS = 4
THRESHOLDS = (0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60)
CONTROL_PHRASES = (
    "Не подключается VPN из дома",
    "Забыл пароль от почты",
    "Не включается ноутбук",
    "Не запускается Excel",
    "Сломалась клавиша на ноуте",
    "помогите",
)

STARTER_ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = STARTER_ROOT / "data" / "train_tickets.json"


def build_pipeline() -> Pipeline:
    """Канонический пайплайн из ТЗ."""
    return Pipeline(
        [
            ("tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))),
            (
                "clf",
                LogisticRegression(random_state=RANDOM_STATE, C=5.0, max_iter=1000),
            ),
        ]
    )


def load_dataset(path: Path) -> tuple[list[str], list[str]]:
    if not path.exists():
        raise SystemExit(f"Не найден датасет: {path}")
    rows = json.loads(path.read_text(encoding="utf-8"))
    texts = [row["text"] for row in rows]
    labels = [row["category"] for row in rows]
    return texts, labels


def print_versions() -> None:
    print(f"Python: {sys.version.split()[0]}")
    print(f"scikit-learn: {sklearn.__version__}")
    print(f"Датасет: {DATA_PATH}")
    print()


def print_cv_metrics(texts: list[str], labels: list[str]) -> None:
    cv = StratifiedKFold(n_splits=N_SPLITS, shuffle=True, random_state=RANDOM_STATE)
    pipeline = build_pipeline()

    accuracy = cross_val_score(pipeline, texts, labels, cv=cv, scoring="accuracy")
    macro_f1 = cross_val_score(pipeline, texts, labels, cv=cv, scoring="f1_macro")

    print(f"{N_SPLITS}-fold StratifiedKFold")
    print(f"accuracy: {accuracy.mean():.3f} ± {accuracy.std():.3f}  {accuracy.round(3).tolist()}")
    print(f"macro-F1: {macro_f1.mean():.3f} ± {macro_f1.std():.3f}  {macro_f1.round(3).tolist()}")
    print()

    predictions = cross_val_predict(pipeline, texts, labels, cv=cv)
    print("classification_report (out-of-fold):")
    print(classification_report(labels, predictions, digits=3, zero_division=0))

    class_labels = sorted(set(labels))
    matrix = confusion_matrix(labels, predictions, labels=class_labels)
    print("confusion_matrix (строки — истина, столбцы — предсказание):")
    print("           " + " ".join(f"{label:>9}" for label in class_labels))
    for label, row in zip(class_labels, matrix):
        print(f"{label:>9}  " + " ".join(f"{value:>9}" for value in row))
    print()


def print_confidence_table(texts: list[str], labels: list[str]) -> None:
    pipeline = build_pipeline()
    pipeline.fit(texts, labels)

    print("Контрольные фразы (модель обучена на всём датасете):")
    for phrase in CONTROL_PHRASES:
        probabilities = pipeline.predict_proba([phrase])[0]
        best_index = probabilities.argmax()
        best_slug = pipeline.classes_[best_index]
        print(f"  {best_slug:9s} {probabilities[best_index]:.3f}  <- {phrase}")
    print()


def print_threshold_sweep(texts: list[str], labels: list[str]) -> None:
    pipeline = build_pipeline()
    pipeline.fit(texts, labels)

    rows = []
    for phrase in CONTROL_PHRASES:
        probabilities = pipeline.predict_proba([phrase])[0]
        rows.append((phrase, pipeline.classes_[probabilities.argmax()], probabilities.max()))

    print("Сколько контрольных фраз прошло бы порог UI:")
    for threshold in THRESHOLDS:
        shown = [row for row in rows if row[2] >= threshold]
        print(f"  threshold={threshold:.2f}: показано {len(shown)} из {len(rows)}")
        for phrase, slug, confidence in shown:
            print(f"    {slug:9s} {confidence:.3f}  {phrase}")
    print()


def print_latency(texts: list[str], labels: list[str]) -> None:
    pipeline = build_pipeline()
    pipeline.fit(texts, labels)

    timings_ms = []
    for _ in range(200):
        started = time.perf_counter()
        pipeline.predict_proba([CONTROL_PHRASES[0]])
        timings_ms.append((time.perf_counter() - started) * 1000)

    print(f"Предсказание: медиана {statistics.median(timings_ms):.3f} мс, "
          f"максимум {max(timings_ms):.3f} мс (200 запусков)")
    print()


def main() -> None:
    texts, labels = load_dataset(DATA_PATH)
    print_versions()
    print(f"Примеров: {len(texts)}, классов: {len(set(labels))}")
    print()
    print_cv_metrics(texts, labels)
    print_confidence_table(texts, labels)
    print_threshold_sweep(texts, labels)
    print_latency(texts, labels)


if __name__ == "__main__":
    main()

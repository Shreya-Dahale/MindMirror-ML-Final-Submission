"""Train TF-IDF + One-vs-Rest Logistic Regression baseline for 28-label emotion classification."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.multiclass import OneVsRestClassifier
from sklearn.pipeline import FeatureUnion, Pipeline

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.constants import EMOTION_LABELS
from app.preprocess import negation_aware_tfidf_text
from training.utils import (
    compute_multilabel_metrics,
    encode_pipe_labels,
    set_seed,
    tune_per_label_thresholds,
)

GOEMOTIONS_DIR = PROJECT_ROOT / "data" / "processed" / "goemotions"
BASELINE_OUT_DIR = PROJECT_ROOT / "models" / "baseline"


def load_split(name: str) -> tuple[list[str], np.ndarray]:
    path = GOEMOTIONS_DIR / f"{name}.parquet"
    df = pd.read_parquet(path)
    texts = [negation_aware_tfidf_text(t) for t in df["text"].astype(str).tolist()]
    y = encode_pipe_labels(df["emotion_labels"].astype(str).tolist())
    return texts, y


def build_baseline_pipeline(c_value: float = 3.0, class_weight: str | None = None) -> Pipeline:
    """Create a negation-aware word+char TF-IDF + One-vs-Rest LogisticRegression pipeline."""
    features = FeatureUnion(
        [
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=60000,
                    sublinear_tf=True,
                    lowercase=True,
                    token_pattern=r"(?u)\b[A-Za-z0-9_']+\b",
                ),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    min_df=5,
                    max_features=40000,
                    sublinear_tf=True,
                    lowercase=True,
                ),
            ),
        ]
    )
    clf = OneVsRestClassifier(
        LogisticRegression(
            C=c_value,
            max_iter=1000,
            solver="liblinear",
            class_weight=class_weight,
            random_state=42,
        ),
        n_jobs=1,
    )
    return Pipeline([("features", features), ("classifier", clf)])


def main() -> None:
    parser = argparse.ArgumentParser(description="Train MindMirror TF-IDF + LogisticRegression baseline.")
    parser.add_argument("--c-value", type=float, default=3.0)
    parser.add_argument("--class-weight", type=str, default="none", choices=["none", "balanced"])
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    set_seed(args.seed)
    BASELINE_OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Loading cleaned GoEmotions train and validation splits...")
    x_train, y_train = load_split("train")
    x_val, y_val = load_split("validation")
    print(f"Train samples: {len(x_train)}, Validation samples: {len(x_val)}")

    cw = None if args.class_weight == "none" else "balanced"
    pipeline = build_baseline_pipeline(c_value=args.c_value, class_weight=cw)

    t0 = time.time()
    print(f"Fitting TF-IDF + OvR LogisticRegression (C={args.c_value}, class_weight={cw})...")
    pipeline.fit(x_train, y_train)
    train_seconds = round(time.time() - t0, 2)
    print(f"Training completed in {train_seconds}s")

    print("Predicting on GoEmotions validation split and tuning per-label thresholds...")
    val_probs = np.asarray(pipeline.predict_proba(x_val), dtype=np.float32)
    thresholds = tune_per_label_thresholds(y_val, val_probs)
    val_metrics = compute_multilabel_metrics(y_val, val_probs, thresholds)
    print(
        f"Validation Macro F1: {val_metrics['macro_f1']} | "
        f"Micro F1: {val_metrics['micro_f1']}"
    )

    artifact_path = BASELINE_OUT_DIR / "baseline_pipeline.joblib"
    joblib.dump(pipeline, artifact_path, compress=3)
    (BASELINE_OUT_DIR / "thresholds.json").write_text(
        json.dumps(thresholds, indent=2), encoding="utf-8"
    )

    metadata = {
        "model_version": "mindmirror-tfidf-logreg-v1.0.0",
        "model_type": "baseline",
        "architecture": "FeatureUnion(WordTFIDF(1,2)+CharTFIDF(3,5)) + OneVsRest(LogisticRegression)",
        "labels": list(EMOTION_LABELS),
        "hyperparameters": {
            "c_value": args.c_value,
            "class_weight": cw,
            "seed": args.seed,
            "negation_scoping": True,
        },
        "train_samples": len(x_train),
        "validation_samples": len(x_val),
        "train_time_seconds": train_seconds,
        "validation_metrics_tuned": {
            "macro_f1": val_metrics["macro_f1"],
            "micro_f1": val_metrics["micro_f1"],
            "weighted_f1": val_metrics["weighted_f1"],
        },
    }
    (BASELINE_OUT_DIR / "model_metadata.json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    print(f"Saved baseline model artifacts to {BASELINE_OUT_DIR}")


if __name__ == "__main__":
    main()

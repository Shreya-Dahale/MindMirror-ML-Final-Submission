"""Standalone validation-only threshold tuner for saved MindMirror models."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.config import Settings
from app.predict import MindMirrorPredictor
from training.utils import compute_multilabel_metrics, encode_pipe_labels, tune_per_label_thresholds

VAL_PATH = PROJECT_ROOT / "data" / "processed" / "goemotions" / "validation.parquet"


def main() -> None:
    parser = argparse.ArgumentParser(description="Tune per-label F1 thresholds on validation split.")
    parser.add_argument("--model-type", choices=["baseline", "transformer"], required=True)
    args = parser.parse_args()

    settings = Settings(model_type=args.model_type, ml_service_key="tuning-placeholder")
    predictor = MindMirrorPredictor(settings=settings)

    val_df = pd.read_parquet(VAL_PATH)
    val_texts = val_df["text"].astype(str).tolist()
    y_val = encode_pipe_labels(val_df["emotion_labels"].astype(str).tolist())

    probs = predictor.predict_texts(val_texts)
    tuned = tune_per_label_thresholds(y_val, probs)
    metrics = compute_multilabel_metrics(y_val, probs, tuned)

    out_path = predictor.model_dir / "thresholds.json"
    out_path.write_text(json.dumps(tuned, indent=2), encoding="utf-8")
    print(
        f"Updated thresholds at {out_path} -> "
        f"Val Macro F1: {metrics['macro_f1']} | Micro F1: {metrics['micro_f1']}"
    )


if __name__ == "__main__":
    main()

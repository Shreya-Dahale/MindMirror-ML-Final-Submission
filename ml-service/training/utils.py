"""Shared training, encoding, seed, and multi-label evaluation utilities."""

from __future__ import annotations

import os
import random
from pathlib import Path

import numpy as np
from sklearn.metrics import f1_score, precision_recall_fscore_support

from app.constants import EMOTION_LABELS, LABEL_TO_INDEX

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def set_seed(seed: int = 42) -> None:
    """Fix random seeds for reproducibility across Python, NumPy, and PyTorch."""
    random.seed(seed)
    np.random.seed(seed)
    os.environ["PYTHONHASHSEED"] = str(seed)
    try:
        import torch

        torch.manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(seed)
    except ImportError:
        pass


def encode_pipe_labels(label_strings: list[str]) -> np.ndarray:
    """Convert pipe-delimited emotion label names into an (N, 28) binary float32 matrix."""
    y = np.zeros((len(label_strings), len(EMOTION_LABELS)), dtype=np.float32)
    for row_idx, raw in enumerate(label_strings):
        for lbl in str(raw).split("|"):
            lbl = lbl.strip()
            if lbl in LABEL_TO_INDEX:
                y[row_idx, LABEL_TO_INDEX[lbl]] = 1.0
    return y


def compute_multilabel_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    thresholds: np.ndarray | dict[str, float],
) -> dict[str, object]:
    """Compute macro F1, micro F1, weighted F1, and per-label precision/recall/F1."""
    if isinstance(thresholds, dict):
        thr_vec = np.array([float(thresholds[lbl]) for lbl in EMOTION_LABELS], dtype=np.float32)
    else:
        thr_vec = np.asarray(thresholds, dtype=np.float32)

    y_pred = (y_prob >= thr_vec).astype(int)
    y_true_int = y_true.astype(int)

    macro_f1 = float(f1_score(y_true_int, y_pred, average="macro", zero_division=0))
    micro_f1 = float(f1_score(y_true_int, y_pred, average="micro", zero_division=0))
    weighted_f1 = float(f1_score(y_true_int, y_pred, average="weighted", zero_division=0))

    prec, rec, f1, sup = precision_recall_fscore_support(
        y_true_int, y_pred, average=None, zero_division=0
    )

    per_label: dict[str, dict[str, float | int]] = {}
    active_f1s: list[float] = []
    for idx, label in enumerate(EMOTION_LABELS):
        support_val = int(sup[idx])
        f1_val = float(f1[idx])
        if support_val > 0:
            active_f1s.append(f1_val)
        per_label[label] = {
            "precision": round(float(prec[idx]), 4),
            "recall": round(float(rec[idx]), 4),
            "f1": round(f1_val, 4),
            "support": support_val,
            "predicted_positives": int(y_pred[:, idx].sum()),
            "threshold": round(float(thr_vec[idx]), 4),
        }

    active_macro_f1 = float(np.mean(active_f1s)) if active_f1s else 0.0

    return {
        "macro_f1": round(macro_f1, 4),
        "active_macro_f1": round(active_macro_f1, 4),
        "micro_f1": round(micro_f1, 4),
        "weighted_f1": round(weighted_f1, 4),
        "active_label_count": len(active_f1s),
        "per_label": per_label,
    }


def tune_per_label_thresholds(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    grid: np.ndarray | None = None,
    min_threshold: float = 0.05,
    max_threshold: float = 0.85,
) -> dict[str, float]:
    """Tune per-label F1-maximizing thresholds on validation data only.

    Falls back to 0.35 if a label has zero positive examples in validation.
    """
    if grid is None:
        grid = np.round(np.arange(min_threshold, max_threshold + 1e-9, 0.05), 2)

    tuned: dict[str, float] = {}
    y_true_int = y_true.astype(int)

    for idx, label in enumerate(EMOTION_LABELS):
        col_true = y_true_int[:, idx]
        col_prob = y_prob[:, idx]
        if col_true.sum() == 0:
            tuned[label] = 0.35
            continue

        best_thr = 0.35
        best_f1 = -1.0
        for thr in grid:
            pred = (col_prob >= thr).astype(int)
            tp = int(((pred == 1) & (col_true == 1)).sum())
            fp = int(((pred == 1) & (col_true == 0)).sum())
            fn = int(((pred == 0) & (col_true == 1)).sum())
            denom = 2 * tp + fp + fn
            f1_val = (2.0 * tp / denom) if denom > 0 else 0.0
            # Tie-breaker prefers threshold closer to 0.35 for stability
            if f1_val > best_f1 or (
                abs(f1_val - best_f1) < 1e-9 and abs(float(thr) - 0.35) < abs(best_thr - 0.35)
            ):
                best_f1 = f1_val
                best_thr = float(thr)

        tuned[label] = round(best_thr, 2)

    return tuned

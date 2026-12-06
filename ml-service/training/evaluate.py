"""Evaluate Baseline and Transformer models on GoEmotions test and MindMirror deduplicated journal sets."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.config import Settings
from app.constants import EMOTION_LABELS
from app.predict import MindMirrorPredictor
from training.utils import compute_multilabel_metrics, encode_pipe_labels

GOEMOTIONS_TEST_PATH = PROJECT_ROOT / "data" / "processed" / "goemotions" / "test.parquet"
MINDMIRROR_EVAL_PATH = PROJECT_ROOT / "data" / "processed" / "mindmirror_unique_sentences.csv"
DOCS_DIR = PROJECT_ROOT / "docs"


def collect_failure_examples(
    texts: list[str],
    y_true: np.ndarray,
    y_prob: np.ndarray,
    thresholds: dict[str, float],
    limit: int = 8,
) -> list[dict[str, object]]:
    """Collect real misclassified or missed-label examples for error analysis."""
    thr_vec = np.array([thresholds[lbl] for lbl in EMOTION_LABELS], dtype=np.float32)
    y_pred = (y_prob >= thr_vec).astype(int)
    y_true_int = y_true.astype(int)

    failures: list[dict[str, object]] = []
    for idx, text in enumerate(texts):
        true_lbls = [EMOTION_LABELS[j] for j in range(len(EMOTION_LABELS)) if y_true_int[idx, j] == 1]
        pred_lbls = [EMOTION_LABELS[j] for j in range(len(EMOTION_LABELS)) if y_pred[idx, j] == 1]
        if set(true_lbls) != set(pred_lbls):
            top3_idx = np.argsort(-y_prob[idx])[:3]
            top3 = [
                {"label": EMOTION_LABELS[j], "score": round(float(y_prob[idx, j]), 4)}
                for j in top3_idx
            ]
            failures.append(
                {
                    "text": text,
                    "true_labels": true_lbls,
                    "predicted_labels": pred_lbls,
                    "top_3_scores": top3,
                }
            )
            if len(failures) >= limit:
                break
    return failures


def evaluate_model(model_type: str, go_df: pd.DataFrame, mm_df: pd.DataFrame) -> dict[str, object]:
    """Evaluate a saved model ('baseline' or 'transformer') on both held-out evaluation sets."""
    settings = Settings(model_type=model_type, ml_service_key="eval-placeholder")
    predictor = MindMirrorPredictor(settings=settings)

    go_texts = go_df["text"].astype(str).tolist()
    go_true = encode_pipe_labels(go_df["emotion_labels"].astype(str).tolist())
    go_probs = predictor.predict_texts(go_texts)
    go_metrics = compute_multilabel_metrics(go_true, go_probs, predictor.thresholds)

    # Check truncation rate on GoEmotions test and MindMirror unique sentences
    mm_texts = mm_df["text"].astype(str).tolist()
    mm_true = encode_pipe_labels(mm_df["emotion_labels"].astype(str).tolist())
    mm_probs = predictor.predict_texts(mm_texts)
    mm_metrics = compute_multilabel_metrics(mm_true, mm_probs, predictor.thresholds)

    truncation_stats = {"goemotions_test_truncated": 0, "mindmirror_eval_truncated": 0}
    if predictor.tokenizer is not None:
        max_len = settings.max_sequence_length
        go_lens = [len(ids) for ids in predictor.tokenizer(go_texts, truncation=False)["input_ids"]]
        mm_lens = [len(ids) for ids in predictor.tokenizer(mm_texts, truncation=False)["input_ids"]]
        truncation_stats = {
            "goemotions_test_truncated": int(sum(l > max_len for l in go_lens)),
            "goemotions_test_total": len(go_lens),
            "mindmirror_eval_truncated": int(sum(l > max_len for l in mm_lens)),
            "mindmirror_eval_total": len(mm_lens),
        }

    return {
        "model_version": predictor.model_version,
        "model_type": model_type,
        "thresholds": predictor.thresholds,
        "truncation_stats": truncation_stats,
        "goemotions_test": go_metrics,
        "mindmirror_unique_eval": mm_metrics,
        "goemotions_failure_examples": collect_failure_examples(
            go_texts, go_true, go_probs, predictor.thresholds, limit=6
        ),
        "mindmirror_failure_examples": collect_failure_examples(
            mm_texts, mm_true, mm_probs, predictor.thresholds, limit=8
        ),
    }


def write_evaluation_markdown(results: dict[str, object], out_path: Path) -> None:
    """Write human-readable EVALUATION_REPORT.md with actual measured numbers."""
    base = results["baseline"]
    trf = results["transformer"]

    lines = [
        "# MindMirror ML Evaluation Report",
        "",
        "This report contains **actual measured metrics** from evaluating both trained models on two strictly held-out test sets (zero train/test overlap):",
        "1. **GoEmotions Held-Out Test Split** (all 28 emotion labels, real Reddit comments).",
        "2. **MindMirror Deduplicated Journal Sentence Set** (`196` unique authored sentences extracted from `mindmirror_journal_sentence_labels.csv` after removing `109,804` duplicate rows; `25` active labels present, `3` labels absent: `confusion`, `disgust`, `grief`).",
        "",
        "> [!NOTE]",
        "> Per MindMirror Project Plan Section 5.5, per-label thresholds were tuned exclusively on the GoEmotions **validation** split and frozen prior to running this final held-out evaluation.",
        "",
        "## 1. Overall Comparison",
        "",
        "| Model | Version | GoEmotions Test Macro F1 | GoEmotions Test Micro F1 | MindMirror Eval Macro F1 (28-lbl) | MindMirror Active Macro F1 (25-lbl) | MindMirror Eval Micro F1 |",
        "|---|---|---:|---:|---:|---:|---:|",
        f"| TF-IDF + Logistic Regression Baseline | `{base['model_version']}` | {base['goemotions_test']['macro_f1']:.4f} | {base['goemotions_test']['micro_f1']:.4f} | {base['mindmirror_unique_eval']['macro_f1']:.4f} | {base['mindmirror_unique_eval']['active_macro_f1']:.4f} | {base['mindmirror_unique_eval']['micro_f1']:.4f} |",
        f"| Fine-tuned DistilRoBERTa | `{trf['model_version']}` | {trf['goemotions_test']['macro_f1']:.4f} | {trf['goemotions_test']['micro_f1']:.4f} | {trf['mindmirror_unique_eval']['macro_f1']:.4f} | {trf['mindmirror_unique_eval']['active_macro_f1']:.4f} | {trf['mindmirror_unique_eval']['micro_f1']:.4f} |",
        "",
        "## 2. Per-Label Precision, Recall, and F1 (GoEmotions Held-Out Test)",
        "",
        "| Label | Support | Baseline P | Baseline R | Baseline F1 | Transformer P | Transformer R | Transformer F1 | Tuned Threshold (Transformer) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]

    base_pl = base["goemotions_test"]["per_label"]
    trf_pl = trf["goemotions_test"]["per_label"]
    for lbl in EMOTION_LABELS:
        b = base_pl[lbl]
        t = trf_pl[lbl]
        lines.append(
            f"| `{lbl}` | {t['support']} | {b['precision']:.4f} | {b['recall']:.4f} | {b['f1']:.4f} | "
            f"{t['precision']:.4f} | {t['recall']:.4f} | {t['f1']:.4f} | {t['threshold']:.2f} |"
        )

    lines.extend([
        "",
        "## 3. Per-Label Performance on MindMirror Unique Journal Sentences (196 sentences)",
        "",
        "| Label | Support | Baseline F1 | Transformer P | Transformer R | Transformer F1 |",
        "|---|---:|---:|---:|---:|---:|",
    ])
    mm_base_pl = base["mindmirror_unique_eval"]["per_label"]
    mm_trf_pl = trf["mindmirror_unique_eval"]["per_label"]
    for lbl in EMOTION_LABELS:
        b = mm_base_pl[lbl]
        t = mm_trf_pl[lbl]
        lines.append(
            f"| `{lbl}` | {t['support']} | {b['f1']:.4f} | {t['precision']:.4f} | {t['recall']:.4f} | {t['f1']:.4f} |"
        )

    lines.extend([
        "",
        "## 4. Truncation Check (`max_length = 128`)",
        f"- GoEmotions test truncated sequences: `{trf['truncation_stats'].get('goemotions_test_truncated', 0)}` / `{trf['truncation_stats'].get('goemotions_test_total', 0)}`",
        f"- MindMirror journal sentences truncated: `{trf['truncation_stats'].get('mindmirror_eval_truncated', 0)}` / `{trf['truncation_stats'].get('mindmirror_eval_total', 0)}`",
        "",
        "## 5. Failure Examples (Transformer on MindMirror Journal Sentences)",
        "",
    ])

    for i, ex in enumerate(trf["mindmirror_failure_examples"], start=1):
        lines.append(f"### Example {i}")
        lines.append(f"- **Text:** \"{ex['text']}\"")
        lines.append(f"- **True Labels:** `{', '.join(ex['true_labels'])}`")
        lines.append(f"- **Predicted Labels:** `{', '.join(ex['predicted_labels']) or 'none'}`")
        top3_str = ", ".join(f"{item['label']} ({item['score']:.3f})" for item in ex["top_3_scores"])
        lines.append(f"- **Top 3 Raw Scores:** {top3_str}")
        lines.append("")

    out_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    go_df = pd.read_parquet(GOEMOTIONS_TEST_PATH)
    mm_df = pd.read_csv(MINDMIRROR_EVAL_PATH)

    print("Evaluating baseline model...")
    baseline_res = evaluate_model("baseline", go_df, mm_df)
    print(
        f"Baseline -> GoEmotions Test Macro F1: {baseline_res['goemotions_test']['macro_f1']} | "
        f"Micro F1: {baseline_res['goemotions_test']['micro_f1']} | "
        f"MindMirror Eval Active Macro F1: {baseline_res['mindmirror_unique_eval']['active_macro_f1']}"
    )

    print("Evaluating transformer model...")
    transformer_res = evaluate_model("transformer", go_df, mm_df)
    print(
        f"Transformer -> GoEmotions Test Macro F1: {transformer_res['goemotions_test']['macro_f1']} | "
        f"Micro F1: {transformer_res['goemotions_test']['micro_f1']} | "
        f"MindMirror Eval Active Macro F1: {transformer_res['mindmirror_unique_eval']['active_macro_f1']}"
    )

    combined = {"baseline": baseline_res, "transformer": transformer_res}
    json_path = DOCS_DIR / "evaluation_results.json"
    json_path.write_text(json.dumps(combined, indent=2), encoding="utf-8")
    md_path = DOCS_DIR / "EVALUATION_REPORT.md"
    write_evaluation_markdown(combined, md_path)
    print(f"Saved evaluation results -> {json_path} and {md_path}")


if __name__ == "__main__":
    main()

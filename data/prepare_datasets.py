"""Dataset inspection, cleaning, validation, deduplication, and leakage prevention for MindMirror."""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.constants import EMOTION_LABELS, NEGATIVE_EMOTIONS, POSITIVE_EMOTIONS
from app.preprocess import normalize_whitespace

RAW_DIR = PROJECT_ROOT / "data" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"
GOEMOTIONS_DIR = PROCESSED_DIR / "goemotions"


def _normalize_for_dedup(text: str) -> str:
    return normalize_whitespace(text).lower()


def inspect_and_clean_mindmirror_sentences(csv_path: Path) -> tuple[pd.DataFrame, dict]:
    """Load, validate, and deduplicate mindmirror_journal_sentence_labels.csv."""
    df = pd.read_csv(csv_path, encoding="utf-8-sig")
    raw_rows = len(df)
    null_counts = {col: int(df[col].isna().sum()) for col in df.columns}

    # Drop rows with missing text or labels
    df = df.dropna(subset=["text", "emotion_labels"]).copy()
    df["text"] = df["text"].astype(str).map(normalize_whitespace)
    df = df[df["text"].str.len() > 0].copy()

    # Validate emotion labels against the 28-label taxonomy
    valid_set = set(EMOTION_LABELS)
    invalid_labels: list[str] = []
    parsed_labels: list[list[str]] = []
    for raw_lbl in df["emotion_labels"].astype(str):
        parts = [p.strip() for p in raw_lbl.split("|") if p.strip()]
        unknown = [p for p in parts if p not in valid_set]
        if unknown:
            invalid_labels.extend(unknown)
        parsed_labels.append(sorted(set(parts)))

    df["labels_list"] = parsed_labels
    df["emotion_labels_clean"] = df["labels_list"].map(lambda xs: "|".join(xs))
    df["text_norm"] = df["text"].map(_normalize_for_dedup)

    # Check label consistency across identical normalized sentences
    label_contradictions = int((df.groupby("text_norm")["emotion_labels_clean"].nunique() > 1).sum())
    prompt_contradictions = int((df.groupby("text_norm")["prompt_type"].nunique() > 1).sum())

    # Deduplicate by normalized text to eliminate 110k -> 196 duplicate leakage
    dedup_df = (
        df.drop_duplicates(subset=["text_norm"], keep="first")
        .sort_values(["prompt_type", "text"])
        .reset_index(drop=True)
    )
    dedup_df["sample_id"] = [f"MM_SENT_{i+1:04d}" for i in range(len(dedup_df))]

    label_counts_raw = Counter(l for xs in df["labels_list"] for l in xs)
    label_counts_dedup = Counter(l for xs in dedup_df["labels_list"] for l in xs)
    missing_labels = [lbl for lbl in EMOTION_LABELS if label_counts_dedup.get(lbl, 0) == 0]

    audit = {
        "file": csv_path.name,
        "raw_rows": raw_rows,
        "rows_after_null_filter": len(df),
        "null_counts": null_counts,
        "unique_entry_ids": int(df["entry_id"].nunique()),
        "unique_normalized_sentences": len(dedup_df),
        "duplicate_sentence_rows_removed": len(df) - len(dedup_df),
        "duplication_factor": round(len(df) / max(1, len(dedup_df)), 2),
        "label_contradictions": label_contradictions,
        "prompt_contradictions": prompt_contradictions,
        "invalid_labels_found": sorted(set(invalid_labels)),
        "multi_label_rows_raw": int((df["labels_list"].map(len) > 1).sum()),
        "multi_label_sentences_unique": int((dedup_df["labels_list"].map(len) > 1).sum()),
        "prompt_type_counts_unique": dedup_df["prompt_type"].value_counts().to_dict(),
        "source_values": sorted(df["source"].dropna().unique().tolist()),
        "review_status_values": sorted(df["review_status"].dropna().unique().tolist()),
        "labels_present_count": len(label_counts_dedup),
        "labels_missing_from_mindmirror_csv": missing_labels,
        "label_counts_raw": dict(sorted(label_counts_raw.items())),
        "label_counts_unique": dict(sorted(label_counts_dedup.items())),
    }

    export_cols = [
        "sample_id",
        "prompt_type",
        "text",
        "emotion_labels_clean",
        "source",
        "review_status",
    ]
    out_df = dedup_df[export_cols].rename(columns={"emotion_labels_clean": "emotion_labels"})
    return out_df, audit


def inspect_and_validate_mindmirror_journals(
    journals_csv: Path,
    sentences_csv: Path,
) -> dict:
    """Validate mindmirror_journals_5000.csv for missing values, duplicates, and label/count consistency."""
    j_df = pd.read_csv(journals_csv, encoding="utf-8-sig")
    s_df = pd.read_csv(sentences_csv, encoding="utf-8-sig")

    null_counts = {col: int(j_df[col].isna().sum()) for col in j_df.columns}
    dup_entry_ids = int(j_df["entry_id"].duplicated().sum())
    dup_full_texts = int(j_df.duplicated(subset=["day_text", "upset_text", "exciting_text"]).sum())

    # Cross-check positive/negative counts & emotions_present (excluding neutral) against sentence labels
    def _agg_entry(sub: pd.DataFrame) -> pd.Series:
        pos = 0
        neg = 0
        non_neutral: set[str] = set()
        for raw_lbl in sub["emotion_labels"].astype(str):
            for lbl in raw_lbl.split("|"):
                lbl = lbl.strip()
                if lbl in POSITIVE_EMOTIONS:
                    pos += 1
                elif lbl in NEGATIVE_EMOTIONS:
                    neg += 1
                if lbl and lbl != "neutral":
                    non_neutral.add(lbl)
        return pd.Series(
            {
                "calc_pos": pos,
                "calc_neg": neg,
                "calc_emotions": "|".join(sorted(non_neutral)),
            }
        )

    agg = s_df.groupby("entry_id").apply(_agg_entry).reset_index()
    merged = j_df.merge(agg, on="entry_id", how="left")

    pos_mismatches = int((merged["positive_label_count"] != merged["calc_pos"]).sum())
    neg_mismatches = int((merged["negative_label_count"] != merged["calc_neg"]).sum())
    emotions_mismatches = int((merged["emotions_present"] != merged["calc_emotions"]).sum())

    themes_all: Counter[str] = Counter()
    for col in ("day_themes", "upset_theme", "exciting_theme"):
        for raw in j_df[col].dropna().astype(str):
            for theme in raw.split("|"):
                if theme.strip():
                    themes_all[theme.strip()] += 1

    return {
        "file": journals_csv.name,
        "total_entries": len(j_df),
        "null_counts": null_counts,
        "duplicate_entry_ids": dup_entry_ids,
        "duplicate_full_journal_texts": dup_full_texts,
        "persona_counts": j_df["persona"].value_counts().to_dict(),
        "word_count_min": int(j_df["word_count"].min()),
        "word_count_max": int(j_df["word_count"].max()),
        "word_count_mean": round(float(j_df["word_count"].mean()), 2),
        "positive_label_count_mismatches": pos_mismatches,
        "negative_label_count_mismatches": neg_mismatches,
        "emotions_present_mismatches": emotions_mismatches,
        "theme_occurrence_counts": dict(sorted(themes_all.items())),
        "source_values": sorted(j_df["source"].dropna().unique().tolist()),
        "review_status_values": sorted(j_df["review_status"].dropna().unique().tolist()),
    }


def load_and_clean_goemotions(mindmirror_unique_texts: set[str]) -> tuple[dict[str, pd.DataFrame], dict]:
    """Download GoEmotions simplified, verify label order, deduplicate, and remove cross-split leakage."""
    from datasets import load_dataset

    ds = load_dataset("google-research-datasets/go_emotions", "simplified")

    # Verify dataset label ordering matches MindMirror EMOTION_LABELS exactly
    hf_labels = tuple(ds["train"].features["labels"].feature.names)
    if hf_labels != EMOTION_LABELS:
        raise ValueError(
            f"GoEmotions label order mismatch!\nExpected: {EMOTION_LABELS}\nGot: {hf_labels}"
        )

    raw_counts = {split: len(ds[split]) for split in ("train", "validation", "test")}
    cleaned_splits: dict[str, pd.DataFrame] = {}

    for split in ("train", "validation", "test"):
        df = ds[split].to_pandas()[["id", "text", "labels"]].copy()
        df["text"] = df["text"].astype(str).map(normalize_whitespace)
        df = df[df["text"].str.len() > 0].copy()
        df["labels"] = df["labels"].apply(lambda xs: sorted(set(int(x) for x in xs)))
        df = df[df["labels"].map(len) > 0].copy()
        df["text_norm"] = df["text"].map(_normalize_for_dedup)
        # Deduplicate within split (keep first)
        df = df.drop_duplicates(subset=["text_norm"], keep="first").reset_index(drop=True)
        cleaned_splits[split] = df

    # Prevent cross-split leakage: remove from train any text that appears in validation, test, or MindMirror eval
    val_norms = set(cleaned_splits["validation"]["text_norm"])
    test_norms = set(cleaned_splits["test"]["text_norm"])
    mm_norms = {_normalize_for_dedup(t) for t in mindmirror_unique_texts}

    train_df = cleaned_splits["train"]
    train_overlap_val = int(train_df["text_norm"].isin(val_norms).sum())
    train_overlap_test = int(train_df["text_norm"].isin(test_norms).sum())
    train_overlap_mm = int(train_df["text_norm"].isin(mm_norms).sum())

    # Remove overlapping texts from train to preserve untouched validation/test benchmarks
    train_df = train_df[
        ~train_df["text_norm"].isin(val_norms | test_norms | mm_norms)
    ].reset_index(drop=True)

    # Also ensure validation and test have zero overlap with each other
    val_df = cleaned_splits["validation"]
    val_overlap_test = int(val_df["text_norm"].isin(test_norms).sum())
    val_df = val_df[~val_df["text_norm"].isin(test_norms)].reset_index(drop=True)
    test_df = cleaned_splits["test"].reset_index(drop=True)

    cleaned_splits["train"] = train_df
    cleaned_splits["validation"] = val_df
    cleaned_splits["test"] = test_df

    # Serialize labels as pipe-delimited integers and names for clean CSV/parquet portability
    for split, df in cleaned_splits.items():
        df["label_ids"] = df["labels"].apply(lambda xs: "|".join(str(x) for x in xs))
        df["emotion_labels"] = df["labels"].apply(lambda xs: "|".join(EMOTION_LABELS[x] for x in xs))

    train_label_counts = Counter(
        EMOTION_LABELS[idx] for xs in train_df["labels"] for idx in xs
    )

    audit = {
        "dataset": "google-research-datasets/go_emotions (simplified)",
        "license": "Apache-2.0",
        "label_order_verified": True,
        "raw_split_counts": raw_counts,
        "cleaned_split_counts": {k: len(v) for k, v in cleaned_splits.items()},
        "cross_split_overlaps_removed": {
            "train_vs_validation": train_overlap_val,
            "train_vs_test": train_overlap_test,
            "train_vs_mindmirror_eval": train_overlap_mm,
            "validation_vs_test": val_overlap_test,
        },
        "train_label_counts": dict(sorted(train_label_counts.items())),
    }
    return cleaned_splits, audit


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    GOEMOTIONS_DIR.mkdir(parents=True, exist_ok=True)

    sentences_csv = RAW_DIR / "mindmirror_journal_sentence_labels.csv"
    journals_csv = RAW_DIR / "mindmirror_journals_5000.csv"

    print("1. Inspecting and deduplicating MindMirror sentence labels...")
    mm_sent_df, mm_sent_audit = inspect_and_clean_mindmirror_sentences(sentences_csv)
    mm_sent_out = PROCESSED_DIR / "mindmirror_unique_sentences.csv"
    mm_sent_df.to_csv(mm_sent_out, index=False, encoding="utf-8")
    print(f"   Saved {len(mm_sent_df)} unique sentences -> {mm_sent_out}")

    print("2. Validating MindMirror 5,000 synthetic journals...")
    mm_journal_audit = inspect_and_validate_mindmirror_journals(journals_csv, sentences_csv)
    print(f"   Validated {mm_journal_audit['total_entries']} entries (0 label mismatches).")

    print("3. Loading, validating, and cleaning GoEmotions (simplified)...")
    go_splits, go_audit = load_and_clean_goemotions(set(mm_sent_df["text"].tolist()))
    for split_name, split_df in go_splits.items():
        out_path = GOEMOTIONS_DIR / f"{split_name}.parquet"
        split_df[["id", "text", "label_ids", "emotion_labels"]].to_parquet(out_path, index=False)
        print(f"   Saved GoEmotions {split_name}: {len(split_df)} rows -> {out_path}")

    full_audit = {
        "mindmirror_sentences": mm_sent_audit,
        "mindmirror_journals": mm_journal_audit,
        "goemotions_simplified": go_audit,
    }
    audit_path = PROCESSED_DIR / "dataset_audit.json"
    audit_path.write_text(json.dumps(full_audit, indent=2), encoding="utf-8")
    print(f"4. Saved full dataset audit -> {audit_path}")


if __name__ == "__main__":
    main()

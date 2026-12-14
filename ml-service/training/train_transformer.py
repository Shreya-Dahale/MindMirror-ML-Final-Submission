"""Fine-tune distilroberta-base for 28-label multi-label emotion classification."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from torch.utils.data import DataLoader, Dataset, Sampler
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    get_linear_schedule_with_warmup,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.constants import EMOTION_LABELS, LABEL_TO_INDEX
from training.utils import (
    compute_multilabel_metrics,
    encode_pipe_labels,
    set_seed,
    tune_per_label_thresholds,
)

GOEMOTIONS_DIR = PROJECT_ROOT / "data" / "processed" / "goemotions"
TRANSFORMER_OUT_DIR = PROJECT_ROOT / "models" / "transformer"


class EmotionDataset(Dataset):
    """Tokenized multi-label dataset for PyTorch DataLoader."""

    def __init__(self, texts: list[str], labels: np.ndarray, tokenizer, max_length: int = 128):
        self.encodings = tokenizer(
            texts,
            truncation=True,
            padding=False,
            max_length=max_length,
        )
        self.labels = labels
        self.lengths = [len(ids) for ids in self.encodings["input_ids"]]

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, idx: int) -> dict[str, object]:
        return {
            "input_ids": self.encodings["input_ids"][idx],
            "attention_mask": self.encodings["attention_mask"][idx],
            "labels": self.labels[idx],
        }


class LengthGroupedBatchSampler(Sampler[list[int]]):
    """Groups sequences of similar lengths into batches to minimize padding overhead on CPU."""

    def __init__(self, lengths: list[int], batch_size: int, seed: int = 42, megabatch_mult: int = 40):
        self.lengths = lengths
        self.batch_size = batch_size
        self.seed = seed
        self.megabatch_size = batch_size * megabatch_mult
        self.epoch = 0

    def __iter__(self):
        rng = np.random.default_rng(self.seed + self.epoch)
        self.epoch += 1
        indices = np.arange(len(self.lengths))
        rng.shuffle(indices)

        batches: list[list[int]] = []
        for start in range(0, len(indices), self.megabatch_size):
            mega = indices[start : start + self.megabatch_size]
            mega_sorted = sorted(mega.tolist(), key=lambda idx: self.lengths[idx])
            for b_start in range(0, len(mega_sorted), self.batch_size):
                batches.append(mega_sorted[b_start : b_start + self.batch_size])

        rng.shuffle(batches)
        for batch in batches:
            yield batch

    def __len__(self) -> int:
        return (len(self.lengths) + self.batch_size - 1) // self.batch_size


def make_collate_fn(pad_token_id: int):
    """Dynamic batch padding collate function."""

    def collate(batch: list[dict[str, object]]) -> dict[str, torch.Tensor]:
        max_len = max(len(item["input_ids"]) for item in batch)  # type: ignore[arg-type]
        input_ids = []
        attention_mask = []
        labels = []
        for item in batch:
            ids: list[int] = item["input_ids"]  # type: ignore[assignment]
            mask: list[int] = item["attention_mask"]  # type: ignore[assignment]
            pad_len = max_len - len(ids)
            input_ids.append(ids + [pad_token_id] * pad_len)
            attention_mask.append(mask + [0] * pad_len)
            labels.append(item["labels"])
        return {
            "input_ids": torch.tensor(input_ids, dtype=torch.long),
            "attention_mask": torch.tensor(attention_mask, dtype=torch.long),
            "labels": torch.tensor(np.asarray(labels), dtype=torch.float32),
        }

    return collate


def rare_preserving_subsample(
    df: pd.DataFrame, y: np.ndarray, max_samples: int, seed: int
) -> tuple[pd.DataFrame, np.ndarray]:
    """Subsample training data while retaining 100% of rare-class rows."""
    if max_samples <= 0 or max_samples >= len(df):
        return df, y

    rng = np.random.default_rng(seed)
    label_counts = y.sum(axis=0)
    rare_mask = np.zeros(len(df), dtype=bool)
    # Always preserve all examples for labels with <= 1,000 examples
    for j, cnt in enumerate(label_counts):
        if cnt <= 1000:
            rare_mask |= y[:, j] > 0.5

    rare_indices = np.where(rare_mask)[0]
    other_indices = np.where(~rare_mask)[0]
    remaining_budget = max(0, max_samples - len(rare_indices))

    if remaining_budget > 0 and len(other_indices) > remaining_budget:
        sampled_other = rng.choice(other_indices, size=remaining_budget, replace=False)
    else:
        sampled_other = other_indices

    selected = np.sort(np.concatenate([rare_indices, sampled_other]))
    return df.iloc[selected].reset_index(drop=True), y[selected]


def load_extra_rows(path: Path) -> tuple[list[str], np.ndarray]:
    """Read extra labelled sentences, failing loudly on labels the model does not know.

    Rows should be single sentences, because inference scores one sentence at a time.
    """
    df = pd.read_csv(path).dropna(subset=["text", "emotion_labels"])
    unknown = {
        label.strip()
        for raw in df["emotion_labels"].astype(str)
        for label in raw.split("|")
        if label.strip() not in LABEL_TO_INDEX
    }
    if unknown:
        raise ValueError(f"Unknown emotion labels in {path}: {sorted(unknown)}")
    return df["text"].astype(str).tolist(), encode_pipe_labels(df["emotion_labels"].astype(str).tolist())


def compute_pos_weights(y_train: np.ndarray, max_weight: float = 5.0) -> torch.Tensor:
    """Compute bounded positive class weights for multi-label BCEWithLogitsLoss."""
    pos_counts = np.maximum(y_train.sum(axis=0), 1.0)
    neg_counts = np.maximum(len(y_train) - pos_counts, 1.0)
    raw_weights = np.sqrt(neg_counts / pos_counts)
    bounded = np.clip(raw_weights, 1.0, max_weight)
    return torch.tensor(bounded, dtype=torch.float32)


def predict_loader(model, loader: DataLoader, device: str) -> np.ndarray:
    """Run inference over DataLoader and return (N, 28) sigmoid probabilities."""
    model.eval()
    probs_list: list[np.ndarray] = []
    with torch.no_grad():
        for batch in loader:
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            logits = model(input_ids=input_ids, attention_mask=attention_mask).logits
            probs = torch.sigmoid(logits).cpu().numpy()
            probs_list.append(probs)
    return np.vstack(probs_list)


def load_pretrained_with_cache_fallback(base_model: str, id2label: dict[int, str]):
    """Load tokenizer and model using local cache first to avoid offline retry delays."""
    try:
        tokenizer = AutoTokenizer.from_pretrained(base_model, local_files_only=True)
        model = AutoModelForSequenceClassification.from_pretrained(
            base_model,
            num_labels=len(EMOTION_LABELS),
            problem_type="multi_label_classification",
            id2label=id2label,
            label2id=LABEL_TO_INDEX,
            local_files_only=True,
        )
        return tokenizer, model
    except Exception:
        tokenizer = AutoTokenizer.from_pretrained(base_model)
        model = AutoModelForSequenceClassification.from_pretrained(
            base_model,
            num_labels=len(EMOTION_LABELS),
            problem_type="multi_label_classification",
            id2label=id2label,
            label2id=LABEL_TO_INDEX,
        )
        return tokenizer, model


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune distilroberta-base for MindMirror.")
    parser.add_argument("--base-model", type=str, default="distilroberta-base")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--eval-batch-size", type=int, default=64)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--max-length", type=int, default=128)
    parser.add_argument("--max-train-samples", type=int, default=18000, help="0 means full train set")
    parser.add_argument("--use-pos-weights", action="store_true")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--extra-train-csv",
        type=Path,
        help="Your own labelled sentences (columns: text, emotion_labels; labels joined with |)",
    )
    parser.add_argument("--output-dir", type=Path, default=TRANSFORMER_OUT_DIR)
    args = parser.parse_args()
    out_dir: Path = args.output_dir

    set_seed(args.seed)
    out_dir.mkdir(parents=True, exist_ok=True)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        torch.set_num_threads(os.cpu_count() or 8)
    print(f"Using device: {device}", flush=True)

    train_df = pd.read_parquet(GOEMOTIONS_DIR / "train.parquet")
    val_df = pd.read_parquet(GOEMOTIONS_DIR / "validation.parquet")

    y_train_full = encode_pipe_labels(train_df["emotion_labels"].astype(str).tolist())
    train_df, y_train = rare_preserving_subsample(
        train_df, y_train_full, args.max_train_samples, args.seed
    )

    train_texts = train_df["text"].astype(str).tolist()
    extra_count = 0
    if args.extra_train_csv:
        extra_texts, y_extra = load_extra_rows(args.extra_train_csv)
        extra_count = len(extra_texts)
        train_texts += extra_texts
        y_train = np.vstack([y_train, y_extra])
    val_texts = val_df["text"].astype(str).tolist()
    y_val = encode_pipe_labels(val_df["emotion_labels"].astype(str).tolist())

    print(
        f"Train samples: {len(train_texts)} (of {len(y_train_full)}) | "
        f"Validation samples: {len(val_texts)}",
        flush=True,
    )

    id2label = {i: lbl for i, lbl in enumerate(EMOTION_LABELS)}
    tokenizer, model = load_pretrained_with_cache_fallback(args.base_model, id2label)
    model.to(device)

    train_ds = EmotionDataset(train_texts, y_train, tokenizer, max_length=args.max_length)
    val_ds = EmotionDataset(val_texts, y_val, tokenizer, max_length=args.max_length)

    collate_fn = make_collate_fn(tokenizer.pad_token_id or 1)
    batch_sampler = LengthGroupedBatchSampler(
        train_ds.lengths, batch_size=args.batch_size, seed=args.seed
    )
    train_loader = DataLoader(train_ds, batch_sampler=batch_sampler, collate_fn=collate_fn)
    val_loader = DataLoader(
        val_ds, batch_size=args.eval_batch_size, shuffle=False, collate_fn=collate_fn
    )

    pos_weights = compute_pos_weights(y_train).to(device) if args.use_pos_weights else None
    criterion = torch.nn.BCEWithLogitsLoss(pos_weight=pos_weights)

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
    total_steps = len(train_loader) * args.epochs
    warmup_steps = max(1, int(0.1 * total_steps))
    scheduler = get_linear_schedule_with_warmup(
        optimizer, num_warmup_steps=warmup_steps, num_training_steps=total_steps
    )

    best_score = -1.0
    best_epoch = 0
    history: list[dict[str, float | int]] = []
    t_start = time.time()

    for epoch in range(1, args.epochs + 1):
        ep_start = time.time()
        model.train()
        running_loss = 0.0

        for step, batch in enumerate(train_loader, start=1):
            optimizer.zero_grad()
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            targets = batch["labels"].to(device)

            logits = model(input_ids=input_ids, attention_mask=attention_mask).logits
            loss = criterion(logits, targets)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()
            scheduler.step()

            running_loss += float(loss.item())
            if step % 100 == 0 or step == len(train_loader):
                elapsed = time.time() - ep_start
                print(
                    f"Epoch {epoch}/{args.epochs} | Step {step}/{len(train_loader)} "
                    f"| Loss: {running_loss / step:.4f} | Elapsed: {elapsed:.1f}s",
                    flush=True,
                )

        avg_loss = running_loss / max(1, len(train_loader))
        val_probs = predict_loader(model, val_loader, device)
        default_thr = np.full(len(EMOTION_LABELS), 0.35, dtype=np.float32)
        val_metrics_default = compute_multilabel_metrics(y_val, val_probs, default_thr)
        tuned_thr = tune_per_label_thresholds(y_val, val_probs)
        val_metrics_tuned = compute_multilabel_metrics(y_val, val_probs, tuned_thr)

        selection_score = (
            float(val_metrics_tuned["macro_f1"]) + float(val_metrics_tuned["micro_f1"])
        ) / 2.0

        ep_record = {
            "epoch": epoch,
            "train_loss": round(avg_loss, 4),
            "val_macro_f1_at_035": val_metrics_default["macro_f1"],
            "val_micro_f1_at_035": val_metrics_default["micro_f1"],
            "val_macro_f1_tuned": val_metrics_tuned["macro_f1"],
            "val_micro_f1_tuned": val_metrics_tuned["micro_f1"],
            "epoch_seconds": round(time.time() - ep_start, 2),
        }
        history.append(ep_record)
        print(f"Epoch {epoch} summary: {ep_record}", flush=True)

        if selection_score > best_score:
            best_score = selection_score
            best_epoch = epoch
            model.save_pretrained(str(out_dir))
            tokenizer.save_pretrained(str(out_dir))
            (out_dir / "thresholds.json").write_text(
                json.dumps(tuned_thr, indent=2), encoding="utf-8"
            )
            print(f"  -> Saved new best checkpoint (epoch {epoch}) to {out_dir}", flush=True)

    total_seconds = round(time.time() - t_start, 2)
    metadata = {
        "model_version": "mindmirror-distilroberta-goemotions-v1.0.0",
        "model_type": "transformer",
        "base_model": args.base_model,
        "labels": list(EMOTION_LABELS),
        "best_epoch": best_epoch,
        "hyperparameters": {
            "epochs": args.epochs,
            "batch_size": args.batch_size,
            "learning_rate": args.lr,
            "max_length": args.max_length,
            "max_train_samples": args.max_train_samples,
            "use_pos_weights": args.use_pos_weights,
            "seed": args.seed,
        },
        "train_samples": len(train_texts),
        "extra_train_samples": extra_count,
        "total_clean_train_pool": len(y_train_full),
        "validation_samples": len(val_texts),
        "total_train_time_seconds": total_seconds,
        "epoch_history": history,
    }
    (out_dir / "model_metadata.json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    print(f"Training finished in {total_seconds}s. Best epoch: {best_epoch}", flush=True)


if __name__ == "__main__":
    main()

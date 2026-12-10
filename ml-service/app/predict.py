"""Model loading and sentence-level 28-emotion inference for MindMirror."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from app.calculations import (
    apply_thresholds,
    check_crisis_language,
    compute_emotion_analysis,
    compute_tension_signal,
)
from app.config import Settings, get_settings
from app.constants import EMOTION_LABELS, EXPERIMENTAL_NOTICE
from app.preprocess import chunk_long_sentence, negation_aware_tfidf_text, split_sentences
from app.themes import tag_journal_themes

logger = logging.getLogger(__name__)


class MindMirrorPredictor:
    """Loads a trained MindMirror emotion model and runs full journal analysis."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.model_type = self.settings.model_type.lower().strip()
        if self.model_type not in {"transformer", "baseline"}:
            raise ValueError(f"Unsupported MODEL_TYPE: {self.model_type!r}")

        self.model_dir: Path = self.settings.resolve_model_dir(self.model_type)
        self.device: str = "cpu"
        self.model: Any = None
        self.tokenizer: Any = None
        self.thresholds: dict[str, float] = {lbl: 0.35 for lbl in EMOTION_LABELS}
        self.metadata: dict[str, Any] = {}
        self.model_version: str = "unloaded"
        self.loaded: bool = False

        self.load()

    def load(self) -> None:
        """Load model weights/artifacts, thresholds, and metadata from disk."""
        if not self.model_dir.exists():
            raise FileNotFoundError(
                f"Model directory not found: {self.model_dir}. "
                "Run training scripts first (see README.md)."
            )

        thresholds_path = self.model_dir / "thresholds.json"
        if thresholds_path.exists():
            raw_thr = json.loads(thresholds_path.read_text(encoding="utf-8"))
            self.thresholds = {
                lbl: float(raw_thr.get(lbl, 0.35)) for lbl in EMOTION_LABELS
            }

        meta_path = self.model_dir / "model_metadata.json"
        if meta_path.exists():
            self.metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        self.model_version = str(
            self.metadata.get("model_version", f"mindmirror-{self.model_type}-v1.0.0")
        )

        if self.model_type == "transformer":
            import torch
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            self.tokenizer = AutoTokenizer.from_pretrained(str(self.model_dir))
            self.model = AutoModelForSequenceClassification.from_pretrained(str(self.model_dir))
            self.model.to(self.device)
            self.model.eval()
        else:
            artifact_path = self.model_dir / "baseline_pipeline.joblib"
            if not artifact_path.exists():
                raise FileNotFoundError(f"Baseline model file not found: {artifact_path}")
            self.model = joblib.load(artifact_path)
            self.device = "cpu"

        self.loaded = True
        logger.info(
            "Loaded %s model (%s) on %s from %s",
            self.model_type,
            self.model_version,
            self.device,
            self.model_dir,
        )

    def predict_texts(self, texts: list[str]) -> np.ndarray:
        """Predict (N, 28) probabilities in [0.0, 1.0] for raw text chunks."""
        if not texts:
            return np.zeros((0, len(EMOTION_LABELS)), dtype=np.float32)

        if self.model_type == "transformer":
            import torch

            all_probs: list[np.ndarray] = []
            batch_size = 32
            max_len = self.settings.max_sequence_length
            with torch.no_grad():
                for start in range(0, len(texts), batch_size):
                    batch = texts[start : start + batch_size]
                    enc = self.tokenizer(
                        batch,
                        padding=True,
                        truncation=True,
                        max_length=max_len,
                        return_tensors="pt",
                    )
                    enc = {k: v.to(self.device) for k, v in enc.items()}
                    logits = self.model(**enc).logits
                    probs = torch.sigmoid(logits).cpu().numpy()
                    all_probs.append(probs)
            stacked = np.vstack(all_probs)
            return np.clip(stacked, 0.0, 1.0)

        # Baseline TF-IDF + One-vs-Rest LogisticRegression
        processed = [negation_aware_tfidf_text(t) for t in texts]
        probs = self.model.predict_proba(processed)
        return np.clip(np.asarray(probs, dtype=np.float32), 0.0, 1.0)

    def predict_sentences(self, sentences: list[str]) -> list[tuple[dict[str, float], bool]]:
        """Predict 28 emotion probabilities per logical sentence, chunking long sentences cleanly."""
        if not sentences:
            return []

        flat_chunks: list[str] = []
        chunk_slices: list[tuple[int, int, bool]] = []
        for sent in sentences:
            subchunks = chunk_long_sentence(sent, max_words=85, overlap_words=10)
            start_idx = len(flat_chunks)
            flat_chunks.extend(subchunks)
            end_idx = len(flat_chunks)
            chunk_slices.append((start_idx, end_idx, len(subchunks) > 1))

        chunk_probs = self.predict_texts(flat_chunks)
        results: list[tuple[dict[str, float], bool]] = []

        for start_idx, end_idx, was_chunked in chunk_slices:
            # Max-pool across subchunks so emotions at any part of a long sentence are captured
            pooled = chunk_probs[start_idx:end_idx].max(axis=0)
            score_dict = {
                label: round(float(pooled[i]), 6)
                for i, label in enumerate(EMOTION_LABELS)
            }
            results.append((score_dict, was_chunked))

        return results

    def analyze_journal(
        self,
        day_text: str = "",
        upset_text: str = "",
        exciting_text: str = "",
    ) -> dict[str, Any]:
        """Run full MindMirror NLP pipeline across all three journal prompts."""
        prompt_inputs = (
            ("day", day_text or ""),
            ("upset", upset_text or ""),
            ("exciting", exciting_text or ""),
        )

        prompt_sentences: list[tuple[str, int, str]] = []
        prompt_sentence_counts = {"day": 0, "upset": 0, "exciting": 0}
        answered_prompts: list[str] = []

        for prompt_type, raw_text in prompt_inputs:
            sents = split_sentences(raw_text)
            if sents:
                answered_prompts.append(prompt_type)
                prompt_sentence_counts[prompt_type] = len(sents)
                for idx, sent in enumerate(sents, start=1):
                    prompt_sentences.append((prompt_type, idx, sent))

        raw_texts = [item[2] for item in prompt_sentences]
        preds = self.predict_sentences(raw_texts)

        sentence_results: list[dict[str, Any]] = []
        day_sentence_scores: list[dict[str, float]] = []
        truncated_chunks_count = 0

        for (prompt_type, sent_no, sent_text), (scores, was_chunked) in zip(
            prompt_sentences, preds
        ):
            if was_chunked:
                truncated_chunks_count += 1
            filtered = apply_thresholds(scores, self.thresholds)
            detected = [lbl for lbl in EMOTION_LABELS if filtered[lbl] > 0.0]
            if prompt_type == "day":
                day_sentence_scores.append(scores)
            sentence_results.append(
                {
                    "promptType": prompt_type,
                    "sentenceNo": sent_no,
                    "text": sent_text,
                    "wasChunked": was_chunked,
                    "scores": scores,
                    "detectedLabels": detected,
                }
            )

        breakdown = compute_emotion_analysis(sentence_results, self.thresholds)
        tension_signal = compute_tension_signal(day_sentence_scores)
        themes = tag_journal_themes(day_text, upset_text, exciting_text)
        safety_check = check_crisis_language([day_text, upset_text, exciting_text])

        return {
            "modelVersion": self.model_version,
            "modelType": self.model_type,
            "status": breakdown["status"],
            "sentenceResults": sentence_results,
            "emotionPercentages": breakdown["emotionPercentages"],
            "detectedEmotions": breakdown["detectedEmotions"],
            "toneSplit": breakdown["toneSplit"],
            "happinessIndex": breakdown["happinessIndex"],
            "tensionSignal": tension_signal,
            "themes": themes,
            "safetyCheck": safety_check,
            "metadata": {
                "sentenceCount": len(sentence_results),
                "promptSentenceCounts": prompt_sentence_counts,
                "answeredPrompts": answered_prompts,
                "truncatedChunksCount": truncated_chunks_count,
                "experimentalNotice": EXPERIMENTAL_NOTICE,
            },
        }

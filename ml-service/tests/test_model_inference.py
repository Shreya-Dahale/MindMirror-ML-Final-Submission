"""Integration tests for the trained MindMirror models (transformer and baseline)."""

from pathlib import Path

import pytest

from app.config import Settings
from app.constants import EMOTION_LABELS
from app.predict import MindMirrorPredictor

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def test_transformer_model_loads_and_outputs_28_valid_scores(predictor: MindMirrorPredictor):
    assert predictor.loaded is True
    assert predictor.model_type == "transformer"
    assert len(predictor.thresholds) == 28

    results = predictor.predict_sentences(["I am so grateful for my friend helping me today."])
    assert len(results) == 1
    scores, was_chunked = results[0]
    assert was_chunked is False
    assert set(scores.keys()) == set(EMOTION_LABELS)
    assert len(scores) == 28
    for val in scores.values():
        assert 0.0 <= val <= 1.0
    assert scores["gratitude"] > 0.30


def test_baseline_model_loads_and_outputs_28_valid_scores():
    settings = Settings(
        ml_service_key="test-key",
        model_type="baseline",
        baseline_model_dir=str(PROJECT_ROOT / "models" / "baseline"),
    )
    base_pred = MindMirrorPredictor(settings=settings)
    assert base_pred.loaded is True

    results = base_pred.predict_sentences(["I was very nervous before my exam started."])
    assert len(results) == 1
    scores, _ = results[0]
    assert len(scores) == 28
    for val in scores.values():
        assert 0.0 <= val <= 1.0


def test_negation_changes_model_emotion_scores(predictor: MindMirrorPredictor):
    pos_scores, _ = predictor.predict_sentences(["I felt happy and excited about the plan."])[0]
    neg_scores, _ = predictor.predict_sentences(["I did not feel happy or excited about the plan."])[0]

    assert pos_scores["joy"] > neg_scores["joy"]
    assert (
        neg_scores["disappointment"] + neg_scores["sadness"] + neg_scores["annoyance"]
        > pos_scores["disappointment"] + pos_scores["sadness"] + pos_scores["annoyance"]
    )


def test_long_runon_text_chunking_preserves_tail_emotion(predictor: MindMirrorPredictor):
    neutral_prefix = " ".join(["I walked down the street and checked my schedule"] * 18)
    long_text = f"{neutral_prefix}, and at the very end I felt terrified and panicked about losing my passport."
    results = predictor.predict_sentences([long_text])
    assert len(results) == 1
    scores, was_chunked = results[0]
    assert was_chunked is True
    assert len(scores) == 28
    assert max(scores["fear"], scores["nervousness"]) > 0.15

"""Unit tests for MindMirror emotion percentages, tone split, Happiness Index, and Tension Signal."""

import pytest

from app.constants import EMOTION_LABELS
from app.calculations import (
    check_crisis_language,
    compute_emotion_analysis,
    compute_tension_signal,
)


def _zero_scores(**overrides: float) -> dict[str, float]:
    scores = {lbl: 0.0 for lbl in EMOTION_LABELS}
    scores.update(overrides)
    return scores


def test_project_plan_example_breakdown_and_happiness_index():
    """Verify calculations match Project Plan Section 4.3 worked example."""
    sentence_items = [
        {"promptType": "day", "scores": _zero_scores(excitement=0.90)},
        {"promptType": "upset", "scores": _zero_scores(annoyance=0.70, nervousness=0.50)},
        {"promptType": "exciting", "scores": _zero_scores(joy=0.80, relief=0.60)},
    ]
    thresholds = {lbl: 0.40 for lbl in EMOTION_LABELS}
    result = compute_emotion_analysis(sentence_items, thresholds)

    assert result["status"] == "ok"
    assert result["toneSplit"]["positive"] == pytest.approx(65.71, abs=0.05)
    assert result["toneSplit"]["negative"] == pytest.approx(34.29, abs=0.05)
    assert result["toneSplit"]["neutral"] == 0.0
    assert result["toneSplit"]["unclear"] == 0.0
    assert sum(result["toneSplit"].values()) == pytest.approx(100.0, abs=0.1)
    assert sum(result["emotionPercentages"].values()) == pytest.approx(100.0, abs=0.1)
    assert result["happinessIndex"] == pytest.approx(65.71, abs=0.1)


def test_project_plan_example_tension_signal():
    """Verify Tension Signal matches Project Plan Section 4.2 worked example."""
    day_scores = [
        _zero_scores(nervousness=0.20, joy=0.80),
        _zero_scores(annoyance=0.55, fear=0.10),
        _zero_scores(anger=0.05, neutral=0.90),
    ]
    # (0.20 + 0.55 + 0.05) / 3 * 100 = 26.67
    tension = compute_tension_signal(day_scores)
    assert tension == pytest.approx(26.67, abs=0.01)


def test_tension_signal_returns_none_for_empty_day_text():
    assert compute_tension_signal([]) is None


def test_no_clear_result_when_no_scores_pass_thresholds():
    sentence_items = [
        {"promptType": "day", "scores": _zero_scores(joy=0.12, neutral=0.15)},
    ]
    thresholds = {lbl: 0.50 for lbl in EMOTION_LABELS}
    result = compute_emotion_analysis(sentence_items, thresholds)
    assert result["status"] == "no_clear_result"
    assert result["happinessIndex"] is None
    assert result["detectedEmotions"] == []


def test_no_data_when_no_sentences():
    thresholds = {lbl: 0.35 for lbl in EMOTION_LABELS}
    result = compute_emotion_analysis([], thresholds)
    assert result["status"] == "no_data"
    assert result["happinessIndex"] is None


def test_crisis_language_check_flags_and_never_claims_safe():
    flagged = check_crisis_language(["I feel like I want to die."])
    assert flagged["crisisKeywordsDetected"] is True
    assert "14416" in str(flagged["notice"])

    unflagged = check_crisis_language(["Today was calm."])
    assert unflagged["crisisKeywordsDetected"] is False
    assert "never determines that a user is safe" in str(unflagged["notice"]).lower()

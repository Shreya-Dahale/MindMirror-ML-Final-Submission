"""Emotion percentages, tone split, Happiness Index, Tension Signal, and safety screen."""

from __future__ import annotations

import re
from typing import Mapping, Sequence

from app.constants import (
    CRISIS_PATTERNS,
    CRISIS_SUPPORT_NOTICE,
    EMOTION_LABELS,
    NEGATIVE_EMOTIONS,
    NEUTRAL_EMOTIONS,
    POSITIVE_EMOTIONS,
    TENSION_LABELS,
    UNCLEAR_EMOTIONS,
    get_tone_group,
)

_COMPILED_CRISIS_PATTERNS = [re.compile(pat, flags=re.IGNORECASE) for pat in CRISIS_PATTERNS]


def check_crisis_language(texts: Sequence[str | None]) -> dict[str, object]:
    """Run prototype crisis-language keyword screen across journal prompt texts."""
    combined = " \n ".join(t.strip() for t in texts if t and t.strip())
    detected = any(pat.search(combined) for pat in _COMPILED_CRISIS_PATTERNS) if combined else False
    return {
        "crisisKeywordsDetected": detected,
        "notice": CRISIS_SUPPORT_NOTICE,
    }


def apply_thresholds(
    raw_scores: Mapping[str, float],
    thresholds: Mapping[str, float],
) -> dict[str, float]:
    """Keep scores >= per-label threshold; set scores below threshold to 0.0."""
    filtered: dict[str, float] = {}
    for label in EMOTION_LABELS:
        score = float(raw_scores.get(label, 0.0))
        cutoff = float(thresholds.get(label, 0.5))
        filtered[label] = score if score >= cutoff else 0.0
    return filtered


def compute_tension_signal(day_sentence_scores: Sequence[Mapping[str, float]]) -> float | None:
    """Compute MindMirror Tension Signal from prompt 1 (dayText) unfiltered scores.

    Project Plan Section 4.2 & 5.5:
      - Uses prompt 1 (dayText) only.
      - Uses unfiltered 0-1 scores.
      - Per sentence: max(nervousness, fear, annoyance, anger).
      - Average per-sentence maxima, then multiply by 100.
      - Returns None ('No data', not 0) if dayText has no sentences.
    """
    if not day_sentence_scores:
        return None

    maxima: list[float] = []
    for scores in day_sentence_scores:
        sentence_max = max(float(scores.get(lbl, 0.0)) for lbl in TENSION_LABELS)
        maxima.append(sentence_max)

    avg_max = sum(maxima) / len(maxima)
    return round(avg_max * 100.0, 2)


def compute_emotion_analysis(
    sentence_items: Sequence[dict[str, object]],
    thresholds: Mapping[str, float],
) -> dict[str, object]:
    """Calculate emotion percentages, tone split, and Happiness Index per Project Plan 4.2 & 4.3.

    Uses unrounded floating-point totals throughout and rounds only at output formatting.
    """
    if not sentence_items:
        empty_pcts = {label: 0.0 for label in EMOTION_LABELS}
        return {
            "status": "no_data",
            "emotionPercentages": empty_pcts,
            "detectedEmotions": [],
            "toneSplit": {"positive": 0.0, "negative": 0.0, "neutral": 0.0, "unclear": 0.0},
            "happinessIndex": None,
            "totalKeptScore": 0.0,
        }

    kept_totals: dict[str, float] = {label: 0.0 for label in EMOTION_LABELS}
    for item in sentence_items:
        raw_scores: Mapping[str, float] = item["scores"]  # type: ignore[assignment]
        filtered = apply_thresholds(raw_scores, thresholds)
        for label in EMOTION_LABELS:
            kept_totals[label] += filtered[label]

    grand_total = sum(kept_totals.values())
    if grand_total <= 0.0:
        empty_pcts = {label: 0.0 for label in EMOTION_LABELS}
        return {
            "status": "no_clear_result",
            "emotionPercentages": empty_pcts,
            "detectedEmotions": [],
            "toneSplit": {"positive": 0.0, "negative": 0.0, "neutral": 0.0, "unclear": 0.0},
            "happinessIndex": None,
            "totalKeptScore": 0.0,
        }

    # Unrounded percentages for accurate intermediate calculations (Project Plan Section 11)
    unrounded_pcts: dict[str, float] = {
        label: (kept_totals[label] / grand_total) * 100.0 for label in EMOTION_LABELS
    }

    pos_unrounded = sum(unrounded_pcts[l] for l in POSITIVE_EMOTIONS)
    neg_unrounded = sum(unrounded_pcts[l] for l in NEGATIVE_EMOTIONS)
    neu_unrounded = sum(unrounded_pcts[l] for l in NEUTRAL_EMOTIONS)
    unc_unrounded = sum(unrounded_pcts[l] for l in UNCLEAR_EMOTIONS)

    # Happiness Index = 50 + (positive% - negative%) / 2, clamped to [0, 100]
    happiness_raw = 50.0 + (pos_unrounded - neg_unrounded) / 2.0
    happiness_clamped = max(0.0, min(100.0, happiness_raw))

    emotion_percentages = {label: round(unrounded_pcts[label], 2) for label in EMOTION_LABELS}

    detected_emotions = [
        {
            "label": label,
            "percentage": round(unrounded_pcts[label], 2),
            "totalScore": round(kept_totals[label], 4),
            "group": get_tone_group(label),
        }
        for label in EMOTION_LABELS
        if kept_totals[label] > 0.0
    ]
    detected_emotions.sort(key=lambda x: (-float(x["percentage"]), str(x["label"])))

    tone_split = {
        "positive": round(pos_unrounded, 2),
        "negative": round(neg_unrounded, 2),
        "neutral": round(neu_unrounded, 2),
        "unclear": round(unc_unrounded, 2),
    }

    return {
        "status": "ok",
        "emotionPercentages": emotion_percentages,
        "detectedEmotions": detected_emotions,
        "toneSplit": tone_split,
        "happinessIndex": round(happiness_clamped, 2),
        "totalKeptScore": round(grand_total, 4),
    }

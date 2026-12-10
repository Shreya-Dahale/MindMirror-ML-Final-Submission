"""Scoring + profile prediction for the MindMirror Personality & Behaviour Profile.

Pipeline
--------
1. Likert answers -> reverse-key -> per-scale mean -> 0-100 score -> band (rule-based).
2. Trained classifier (multinomial logistic regression, parameters stored in
   ``models/psychometric/params.json``) -> closest of 8 reflection profiles + probabilities.
   Inference is pure NumPy, so the API does not need scikit-learn at runtime.
3. Optional free text -> existing journal NLP pipeline (emotions / tone / themes) and a
   crisis-language screen.

If the trained model files are missing, steps 1 and 3 still work and ``profile`` is null.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Mapping, Protocol

import numpy as np

from app.calculations import check_crisis_language
from app.psychometric_bank import (
    ARCHETYPE_BY_ID,
    ASSESSMENT_NOTICE,
    ASSESSMENT_VERSION,
    DESCRIPTIVE_ITEMS,
    ITEM_IDS,
    ITEMS_BY_SCALE,
    LIKERT_ITEMS,
    LIKERT_MAX,
    LIKERT_MIN,
    LIKERT_SCALE,
    SCALE_BY_ID,
    SCALES,
)

MIN_ITEMS_PER_SCALE = 2          # of 3
MIN_ITEMS_FOR_PROFILE = 24       # of 30
BAND_LOW = 35.0                  # score < 35  -> "low"
BAND_HIGH = 65.0                 # score > 65  -> "high"; otherwise "moderate"


class _Analyzer(Protocol):
    loaded: bool

    def analyze_journal(self, day_text: str, upset_text: str, exciting_text: str) -> dict[str, Any]: ...


# ----------------------------------------------------------------------------- scoring


def recode(value: int, reverse: bool) -> int:
    """Reverse-key on the 1..5 scale (1<->5, 2<->4, 3 stays 3)."""
    return (LIKERT_MIN + LIKERT_MAX - int(value)) if reverse else int(value)


def band_for(score: float) -> str:
    if score < BAND_LOW:
        return "low"
    if score > BAND_HIGH:
        return "high"
    return "moderate"


def score_scales(responses: Mapping[str, int]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for scale in SCALES:
        items = ITEMS_BY_SCALE[scale["id"]]
        vals = [recode(responses[i["id"]], i["reverse"]) for i in items if i["id"] in responses]
        base = {"id": scale["id"], "name": scale["name"], "group": scale["group"],
                "lowLabel": scale["low"], "highLabel": scale["high"],
                "itemsAnswered": len(vals), "itemsTotal": len(items)}
        if len(vals) < MIN_ITEMS_PER_SCALE:
            out.append({**base, "score": None, "band": "insufficient_data", "label": None,
                        "summary": None})
            continue
        score = (sum(vals) / len(vals) - LIKERT_MIN) / (LIKERT_MAX - LIKERT_MIN) * 100.0
        band = band_for(score)
        if band == "low":
            label, summary = scale["low"], scale["summary_low"]
        elif band == "high":
            label, summary = scale["high"], scale["summary_high"]
        else:
            label = "Balanced"
            summary = f"You sit between {scale['low'].lower()} and {scale['high'].lower()}, flexing both ways."
        out.append({**base, "score": round(score, 1), "band": band, "label": label, "summary": summary})
    return out


# ------------------------------------------------------------------------------- model


class PsychometricModel:
    """Multinomial logistic regression whose parameters live in a plain JSON file."""

    def __init__(self, params: dict[str, Any], directory: Path | None = None):
        self.params = params
        self.directory = directory
        self.feature_ids: list[str] = params["feature_ids"]
        self.classes: list[str] = params["classes"]
        self.mean = np.asarray(params["mean"], dtype=float)
        self.std = np.asarray(params["std"], dtype=float)
        self.coef = np.asarray(params["coef"], dtype=float)         # (K, F)
        self.intercept = np.asarray(params["intercept"], dtype=float)  # (K,)
        self.version: str = params.get("model_version", "unknown")
        if self.coef.shape != (len(self.classes), len(self.feature_ids)):
            raise ValueError("Psychometric params have inconsistent shapes.")

    @classmethod
    def load(cls, directory: str | Path) -> "PsychometricModel | None":
        path = Path(directory) / "params.json"
        if not path.exists():
            return None
        return cls(json.loads(path.read_text(encoding="utf-8")), Path(directory))

    def features(self, responses: Mapping[str, int]) -> np.ndarray:
        """Direction-aligned (reverse-keyed) answers; missing items -> training mean."""
        row = np.empty(len(self.feature_ids), dtype=float)
        item_by_id = {i["id"]: i for i in LIKERT_ITEMS}
        for k, fid in enumerate(self.feature_ids):
            if fid in responses:
                row[k] = recode(responses[fid], item_by_id[fid]["reverse"])
            else:
                row[k] = self.mean[k]
        return row

    def predict_proba(self, responses: Mapping[str, int]) -> np.ndarray:
        x = (self.features(responses) - self.mean) / self.std
        logits = self.coef @ x + self.intercept
        logits -= logits.max()
        p = np.exp(logits)
        return p / p.sum()


def load_psychometric_model(directory: str | Path) -> PsychometricModel | None:
    try:
        return PsychometricModel.load(directory)
    except Exception:  # corrupt / mismatched params must never take the API down
        return None


def predict_profile(responses: Mapping[str, int], model: PsychometricModel | None) -> dict[str, Any] | None:
    if model is None:
        return None
    answered = sum(1 for i in ITEM_IDS if i in responses)
    if answered < MIN_ITEMS_FOR_PROFILE:
        return None
    proba = model.predict_proba(responses)
    order = np.argsort(-proba)
    top = int(order[0])
    top_p = float(proba[top])
    margin = top_p - float(proba[int(order[1])])
    if top_p >= 0.60 and margin >= 0.25:
        confidence = "clear"
    elif top_p >= 0.40:
        confidence = "moderate"
    else:
        confidence = "mixed"
    arche = ARCHETYPE_BY_ID[model.classes[top]]
    return {
        "id": arche["id"], "name": arche["name"], "tagline": arche["tagline"],
        "summary": arche["summary"], "strengths": list(arche["strengths"]),
        "watchouts": list(arche["watchouts"]), "tips": list(arche["tips"]),
        "confidence": confidence,
        "probability": round(top_p, 4),
        "alternatives": [
            {"id": model.classes[int(j)], "name": ARCHETYPE_BY_ID[model.classes[int(j)]]["name"],
             "probability": round(float(proba[int(j)]), 4)}
            for j in order[1:3]
        ],
        "modelVersion": model.version,
    }


# ------------------------------------------------------------------------- free text


def _route_descriptive(descriptive: Mapping[str, str]) -> dict[str, str]:
    slots: dict[str, list[str]] = {"day": [], "upset": [], "exciting": []}
    for item in DESCRIPTIVE_ITEMS:
        text = (descriptive.get(item["id"]) or "").strip()
        if text:
            if text[-1] not in ".!?":
                text += "."
            slots[item["maps_to"]].append(text)
    return {k: " ".join(v) for k, v in slots.items()}


def _summarise_text_analysis(result: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "status": result["status"],
        "modelVersion": result["modelVersion"],
        "happinessIndex": result["happinessIndex"],
        "tensionSignal": result["tensionSignal"],
        "toneSplit": result["toneSplit"],
        "topEmotions": [
            {"label": e["label"], "percentage": e["percentage"], "group": e["group"]}
            for e in result["detectedEmotions"][:5]
        ],
        "themes": result["themes"]["all"],
        "sentenceCount": result["metadata"]["sentenceCount"],
    }


# --------------------------------------------------------------------------- top level


def score_assessment(
    responses: Mapping[str, int],
    descriptive: Mapping[str, str] | None = None,
    model: PsychometricModel | None = None,
    predictor: _Analyzer | None = None,
) -> dict[str, Any]:
    descriptive = descriptive or {}
    scales = score_scales(responses)
    scored = [s for s in scales if s["score"] is not None]
    status = "ok" if len(scored) == len(SCALES) else "insufficient_data"

    profile = predict_profile(responses, model) if status == "ok" else None

    slots = _route_descriptive(descriptive)
    crisis = check_crisis_language(list(slots.values()))
    text_analysis = None
    if any(slots.values()) and predictor is not None and getattr(predictor, "loaded", False):
        raw = predictor.analyze_journal(
            day_text=slots["day"], upset_text=slots["upset"], exciting_text=slots["exciting"]
        )
        text_analysis = _summarise_text_analysis(raw)

    highlights = sorted(scored, key=lambda s: abs(s["score"] - 50.0), reverse=True)[:3]
    return {
        "assessmentVersion": ASSESSMENT_VERSION,
        "status": status,
        "scales": scales,
        "highlights": [
            {"id": s["id"], "name": s["name"], "label": s["label"], "score": s["score"]} for s in highlights
        ] if status == "ok" else [],
        "profile": profile,
        "textAnalysis": text_analysis,
        "safety": {
            "flagged": bool(crisis["crisisKeywordsDetected"]),
            "crisisKeywordsDetected": bool(crisis["crisisKeywordsDetected"]),
            "notice": crisis["notice"],
        },
        "metadata": {
            "likertAnswered": sum(1 for i in ITEM_IDS if i in responses),
            "likertTotal": len(ITEM_IDS),
            "descriptiveAnswered": sum(1 for i in DESCRIPTIVE_ITEMS if (descriptive.get(i["id"]) or "").strip()),
            "descriptiveTotal": len(DESCRIPTIVE_ITEMS),
            "profileModelLoaded": model is not None,
            "textAnalysisAvailable": text_analysis is not None,
            "experimentalNotice": ASSESSMENT_NOTICE,
        },
    }


def get_question_payload() -> dict[str, Any]:
    from app.psychometric_bank import DESCRIPTIVE_ITEMS as D

    return {
        "assessmentVersion": ASSESSMENT_VERSION,
        "notice": ASSESSMENT_NOTICE,
        "totalQuestions": len(LIKERT_ITEMS) + len(D),
        "scale": [dict(x) for x in LIKERT_SCALE],
        "likertQuestions": [{"id": i["id"], "text": i["text"]} for i in LIKERT_ITEMS],
        "descriptiveQuestions": [
            {"id": i["id"], "text": i["text"], "placeholder": i["placeholder"], "optional": True} for i in D
        ],
        "scales": [
            {"id": s["id"], "name": s["name"], "group": s["group"], "lowLabel": s["low"], "highLabel": s["high"]}
            for s in SCALES
        ],
    }

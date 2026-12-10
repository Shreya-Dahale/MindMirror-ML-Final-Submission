"""Tests for the Personality & Behaviour Profile (no emotion-model weights needed)."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app
from app.psychometric import (
    MIN_ITEMS_FOR_PROFILE,
    PsychometricModel,
    load_psychometric_model,
    predict_profile,
    recode,
    score_assessment,
    score_scales,
)
from app.psychometric_bank import (
    ARCHETYPE_IDS,
    ITEM_IDS,
    ITEMS_BY_SCALE,
    LIKERT_ITEMS,
    PROTOTYPES,
    SCALE_IDS,
)

ROOT = Path(__file__).resolve().parent.parent
KEY = "psychometric-test-key"
H = {"X-Service-Key": KEY}


def _all(v: int) -> dict[str, int]:
    return {i: v for i in ITEM_IDS}


def _aligned_high() -> dict[str, int]:
    """Answers that give every scale a score of 100 (reverse items answered 1)."""
    return {i["id"]: (1 if i["reverse"] else 5) for i in LIKERT_ITEMS}


class StubPredictor:
    loaded = True
    model_type = "stub"
    model_version = "stub"
    device = "cpu"

    def __init__(self):
        self.calls = []

    def analyze_journal(self, day_text="", upset_text="", exciting_text=""):
        self.calls.append((day_text, upset_text, exciting_text))
        return {
            "modelVersion": "stub", "modelType": "stub", "status": "ok",
            "happinessIndex": 55.0, "tensionSignal": 30.0,
            "toneSplit": {"positive": 50.0, "negative": 30.0, "neutral": 10.0, "unclear": 10.0},
            "detectedEmotions": [{"label": "joy", "percentage": 50.0, "totalScore": 1.0, "group": "positive"}],
            "themes": {"all": ["friends"], "day": [], "upset": [], "exciting": ["friends"]},
            "metadata": {"sentenceCount": 3},
        }


@pytest.fixture(scope="module")
def model() -> PsychometricModel:
    m = load_psychometric_model(ROOT / "models" / "psychometric")
    assert m is not None, "Run: python training/train_psychometric.py"
    return m


# ---------------------------------------------------------------- bank


def test_bank_structure():
    assert len(LIKERT_ITEMS) == 30
    assert len(SCALE_IDS) == 10
    for sid in SCALE_IDS:
        items = ITEMS_BY_SCALE[sid]
        assert len(items) == 3 and sum(i["reverse"] for i in items) == 1
    # interleaved: adjacent questions never share a scale
    assert all(a["scale"] != b["scale"] for a, b in zip(LIKERT_ITEMS, LIKERT_ITEMS[1:]))


# ---------------------------------------------------------------- scoring


def test_recode():
    assert [recode(v, True) for v in (1, 2, 3, 4, 5)] == [5, 4, 3, 2, 1]
    assert [recode(v, False) for v in (1, 5)] == [1, 5]


def test_neutral_answers_score_fifty_everywhere():
    for s in score_scales(_all(3)):
        assert s["score"] == 50.0 and s["band"] == "moderate"


def test_extremes_and_bands():
    high = score_scales(_aligned_high())
    assert all(s["score"] == 100.0 and s["band"] == "high" for s in high)
    low = score_scales({i["id"]: (5 if i["reverse"] else 1) for i in LIKERT_ITEMS})
    assert all(s["score"] == 0.0 and s["band"] == "low" for s in low)


def test_straight_lining_is_neutralised():
    # "Strongly agree" to everything is not all-high: reverse items cancel part of it.
    for s in score_scales(_all(5)):
        assert s["score"] == pytest.approx(100 * ((5 + 5 + 1) / 3 - 1) / 4, abs=0.1)


def test_scale_needs_two_of_three_items():
    r = _aligned_high()
    del r[ITEMS_BY_SCALE["openness"][0]["id"]]
    o = next(s for s in score_scales(r) if s["id"] == "openness")
    assert o["score"] is not None and o["itemsAnswered"] == 2
    del r[ITEMS_BY_SCALE["openness"][1]["id"]]
    o = next(s for s in score_scales(r) if s["id"] == "openness")
    assert o["score"] is None and o["band"] == "insufficient_data"


# ---------------------------------------------------------------- model


def test_params_consistent(model):
    assert model.classes == list(ARCHETYPE_IDS)
    assert model.feature_ids == list(ITEM_IDS)
    p = model.predict_proba(_all(3))
    assert p.shape == (8,) and p.sum() == pytest.approx(1.0)


def _respondent_like(archetype: str, rng: np.random.Generator) -> dict[str, int]:
    """Draw one answer sheet near a profile prototype (same idea as the generator)."""
    z = dict(zip(("openness", "conscientiousness", "extraversion", "agreeableness", "stability"),
                 np.array(PROTOTYPES[archetype]) + rng.normal(0, 0.45, 5)))
    out = {}
    for it in LIKERT_ITEMS:
        base = z.get(it["scale"], 0.0)
        u = (-1 if it["reverse"] else 1) * 0.8 * base + rng.normal(0, 0.6)
        out[it["id"]] = int(1 + np.searchsorted([-1.0, -0.3, 0.3, 1.0], u))
    return out


def test_profile_prediction_beats_chance_on_clear_cases(model):
    rng = np.random.default_rng(7)
    hits = total = 0
    for a in ("steady_planner", "social_connector", "quiet_reflector", "free_spirit"):
        for _ in range(60):
            prof = predict_profile(_respondent_like(a, rng), model)
            hits += prof["id"] == a
            total += 1
    assert hits / total > 0.55  # chance is 0.125


def test_profile_needs_enough_answers(model):
    r = _aligned_high()
    for iid in ITEM_IDS[: 30 - MIN_ITEMS_FOR_PROFILE + 1]:
        del r[iid]
    assert predict_profile(r, model) is None


def test_profile_handles_missing_items_and_no_model(model):
    r = _respondent_like("steady_planner", np.random.default_rng(1))
    for iid in ITEM_IDS[:4]:
        del r[iid]
    prof = predict_profile(r, model)
    assert prof and prof["confidence"] in {"clear", "moderate", "mixed"}
    assert predict_profile(r, None) is None


# ---------------------------------------------------------------- score_assessment


def test_score_assessment_ok_and_highlights(model):
    res = score_assessment(_aligned_high(), model=model)
    assert res["status"] == "ok" and len(res["scales"]) == 10
    assert len(res["highlights"]) == 3 and res["profile"] is not None
    assert res["safety"]["flagged"] is False
    assert res["metadata"]["profileModelLoaded"] is True


def test_insufficient_data():
    res = score_assessment({"q01": 3}, model=None)
    assert res["status"] == "insufficient_data" and res["profile"] is None and res["highlights"] == []


def test_without_model_scales_still_work():
    res = score_assessment(_aligned_high(), model=None)
    assert res["status"] == "ok" and res["profile"] is None
    assert res["metadata"]["profileModelLoaded"] is False


def test_crisis_text_flagged_even_without_emotion_model():
    res = score_assessment(_all(3), {"d01": "Some days I want to die"}, model=None, predictor=None)
    assert res["safety"]["flagged"] and "14416" in res["safety"]["notice"]
    assert res["textAnalysis"] is None


def test_reflection_routing_to_journal_slots():
    stub = StubPredictor()
    res = score_assessment(_all(3), {"d01": "Exams were rough", "d02": "Friends say I'm kind",
                                      "d03": "Cooking with family."}, predictor=stub)
    day, upset, exciting = stub.calls[0]
    assert upset == "Exams were rough." and day == "Friends say I'm kind." and exciting == "Cooking with family."
    assert res["textAnalysis"]["happinessIndex"] == 55.0


# ---------------------------------------------------------------- API


@pytest.fixture()
def client(monkeypatch, model):
    monkeypatch.setenv("ML_SERVICE_KEY", KEY)
    get_settings.cache_clear()
    yield TestClient(create_app(predictor=StubPredictor(), psychometric_model=model))
    get_settings.cache_clear()


def test_questions_endpoint(client):
    assert client.get("/assessment/questions").status_code == 401
    body = client.get("/assessment/questions", headers=H).json()
    assert body["totalQuestions"] == 33 and len(body["likertQuestions"]) == 30
    assert len(body["descriptiveQuestions"]) == 3 and len(body["scale"]) == 5
    assert set(body["likertQuestions"][0]) == {"id", "text"}  # scale + keying not leaked


def test_score_endpoint_roundtrip(client):
    r = client.post("/assessment/score", headers=H, json={
        "responses": _aligned_high(), "descriptive": {"d02": "Friends say I'm kind"}})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "ok" and body["profile"]["name"]
    assert body["textAnalysis"]["themes"] == ["friends"]


@pytest.mark.parametrize("bad", [
    {"responses": {"q01": 6}}, {"responses": {"q01": 0}}, {"responses": {"q99": 3}},
    {"responses": {"q01": "3"}}, {"responses": {"q01": True}},
    {"responses": {}, "descriptive": {"d99": "x"}}, {"responses": {}, "descriptive": {"d01": "x" * 2001}},
    {"responses": {}, "extra": 1},
])
def test_score_endpoint_rejects_invalid(client, bad):
    assert client.post("/assessment/score", headers=H, json=bad).status_code == 422


def test_health_reports_psychometric_flag(client):
    assert client.get("/health").json()["psychometricModelLoaded"] is True

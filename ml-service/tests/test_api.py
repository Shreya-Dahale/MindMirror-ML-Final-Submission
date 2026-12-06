"""End-to-end API tests for MindMirror FastAPI service."""

import pytest
from fastapi.testclient import TestClient

from app.constants import EMOTION_LABELS
from tests.conftest import TEST_SERVICE_KEY


def test_health_endpoint_reports_loaded_model(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["modelLoaded"] is True
    assert body["labelCount"] == 28
    assert body["modelType"] == "transformer"
    assert "mindmirror" in body["modelVersion"]


def test_analyze_requires_service_key(client: TestClient):
    resp = client.post("/analyze", json={"dayText": "I went for a walk."})
    assert resp.status_code == 401

    resp_bad = client.post(
        "/analyze",
        headers={"X-Service-Key": "wrong-key"},
        json={"dayText": "I went for a walk."},
    )
    assert resp_bad.status_code == 403


def test_analyze_rejects_invalid_inputs(client: TestClient):
    headers = {"X-Service-Key": TEST_SERVICE_KEY}

    # Wrong field type
    resp_type = client.post("/analyze", headers=headers, json={"dayText": 12345})
    assert resp_type.status_code == 422

    # Unknown extra field
    resp_extra = client.post(
        "/analyze",
        headers=headers,
        json={"dayText": "Hello.", "unexpected": "value"},
    )
    assert resp_extra.status_code == 422

    # Exceeds max_text_length (20,000)
    resp_huge = client.post(
        "/analyze",
        headers=headers,
        json={"dayText": "a" * 25000},
    )
    assert resp_huge.status_code == 422


def test_analyze_handles_empty_answers_gracefully(client: TestClient):
    headers = {"X-Service-Key": TEST_SERVICE_KEY}
    resp = client.post(
        "/analyze",
        headers=headers,
        json={"dayText": "", "upsetText": "   ", "excitingText": ""},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "no_data"
    assert body["happinessIndex"] is None
    assert body["tensionSignal"] is None
    assert body["sentenceResults"] == []
    assert body["detectedEmotions"] == []
    assert len(body["emotionPercentages"]) == 28


def test_analyze_full_journal_contract_and_ranges(client: TestClient):
    headers = {"X-Service-Key": TEST_SERVICE_KEY}
    payload = {
        "dayText": (
            "Today I woke up early to catch a train for college. "
            "Traffic on the way made me a little nervous about being late."
        ),
        "upsetText": "Someone had taken my reserved seat and argued rudely with me.",
        "excitingText": (
            "When we reached our destination, the orange sunset over the hills looked breathtaking, "
            "and I felt so relieved and grateful."
        ),
    }
    resp = client.post("/analyze", headers=headers, json=payload)
    assert resp.status_code == 200
    body = resp.json()

    assert body["status"] == "ok"
    assert body["modelVersion"]
    assert len(body["sentenceResults"]) == 4

    for item in body["sentenceResults"]:
        assert len(item["scores"]) == 28
        assert set(item["scores"].keys()) == set(EMOTION_LABELS)
        for v in item["scores"].values():
            assert 0.0 <= v <= 1.0

    assert len(body["emotionPercentages"]) == 28
    assert sum(body["emotionPercentages"].values()) == pytest.approx(100.0, abs=0.2)

    tone_sum = (
        body["toneSplit"]["positive"]
        + body["toneSplit"]["negative"]
        + body["toneSplit"]["neutral"]
        + body["toneSplit"]["unclear"]
    )
    assert tone_sum == pytest.approx(100.0, abs=0.2)
    assert 0.0 <= body["happinessIndex"] <= 100.0
    assert 0.0 <= body["tensionSignal"] <= 100.0
    assert "travel" in body["themes"]["all"]
    assert "nature" in body["themes"]["exciting"]


def test_analyze_preserves_negation_and_handles_missing_day_text(client: TestClient):
    headers = {"X-Service-Key": TEST_SERVICE_KEY}
    resp = client.post(
        "/analyze",
        headers=headers,
        json={
            "dayText": "",
            "upsetText": "I was not happy with how the meeting went.",
            "excitingText": "",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["tensionSignal"] is None
    assert len(body["sentenceResults"]) == 1
    assert "not happy" in body["sentenceResults"][0]["text"]
    assert body["sentenceResults"][0]["promptType"] == "upset"


def test_analyze_handles_long_multi_sentence_journal(client: TestClient):
    headers = {"X-Service-Key": TEST_SERVICE_KEY}
    long_day = " ".join(
        [
            "I finished my morning study session and organized my desk.",
            "Then my manager sent an urgent spreadsheet update before lunch.",
            "I felt tense trying to check all the formulas on time.",
        ]
        * 6
    )
    resp = client.post(
        "/analyze",
        headers=headers,
        json={"dayText": long_day, "upsetText": "", "excitingText": "My friend called in the evening!"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["metadata"]["sentenceCount"] == 19
    assert body["tensionSignal"] is not None
    assert "work" in body["themes"]["day"]
    assert "friends" in body["themes"]["exciting"]

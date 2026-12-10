"""Pytest fixtures for MindMirror ML service tests."""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import create_app
from app.predict import MindMirrorPredictor

TEST_SERVICE_KEY = "test-mindmirror-service-key-12345"
PROJECT_ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def predictor() -> MindMirrorPredictor:
    """Load the actual trained MindMirror transformer model (or fail clearly if missing)."""
    os.environ["ML_SERVICE_KEY"] = TEST_SERVICE_KEY
    get_settings.cache_clear()
    settings = Settings(
        ml_service_key=TEST_SERVICE_KEY,
        model_type="transformer",
        transformer_model_dir=str(PROJECT_ROOT / "models" / "transformer"),
        baseline_model_dir=str(PROJECT_ROOT / "models" / "baseline"),
        max_text_length=20000,
    )
    return MindMirrorPredictor(settings=settings)


@pytest.fixture(scope="session")
def client(predictor: MindMirrorPredictor) -> TestClient:
    """Create a FastAPI TestClient wired to the real loaded predictor and test service key."""
    os.environ["ML_SERVICE_KEY"] = TEST_SERVICE_KEY
    get_settings.cache_clear()
    app = create_app(predictor=predictor)
    return TestClient(app)

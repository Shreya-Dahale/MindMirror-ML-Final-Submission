"""FastAPI application for the MindMirror ML/NLP Emotion & Theme Analysis Service."""

from __future__ import annotations

import logging
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, status

from app.config import Settings, get_settings
from app.constants import EMOTION_LABELS
from app.predict import MindMirrorPredictor
from app.schemas import AnalyzeRequest, AnalyzeResponse, HealthResponse

logger = logging.getLogger("mindmirror.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the trained MindMirror ML predictor once at startup."""
    settings = get_settings()
    logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO))
    try:
        app.state.predictor = MindMirrorPredictor(settings=settings)
    except Exception as exc:  # pragma: no cover - surfaced via /health or startup logs
        logger.exception("Failed to initialize MindMirror predictor at startup: %s", exc)
        app.state.predictor = None
        app.state.load_error = str(exc)
    else:
        app.state.load_error = None
    yield


def create_app(predictor: MindMirrorPredictor | None = None) -> FastAPI:
    """FastAPI app factory (accepts optional preloaded predictor for testing)."""
    app = FastAPI(
        title="MindMirror ML Service",
        description=(
            "28-label multi-label emotion detection, tone split, experimental indices, "
            "and theme tagging for MindMirror guided journals."
        ),
        version="1.0.0",
        lifespan=None if predictor is not None else lifespan,
    )
    if predictor is not None:
        app.state.predictor = predictor
        app.state.load_error = None

    def verify_service_key(
        x_service_key: str | None = Header(default=None, alias="X-Service-Key"),
        settings: Settings = Depends(get_settings),
    ) -> None:
        expected = settings.ml_service_key.strip()
        if not expected:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="ML_SERVICE_KEY is not configured on the server.",
            )
        if not x_service_key:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing X-Service-Key header.",
            )
        if not secrets.compare_digest(x_service_key, expected):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid X-Service-Key.",
            )

    @app.get("/health", response_model=HealthResponse, tags=["System"])
    def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
        active_predictor: MindMirrorPredictor | None = getattr(app.state, "predictor", None)
        if active_predictor is None or not active_predictor.loaded:
            return HealthResponse(
                status="degraded",
                service="mindmirror-ml-service",
                modelLoaded=False,
                modelType=settings.model_type,
                modelVersion="unavailable",
                labelCount=len(EMOTION_LABELS),
                device="cpu",
                maxSequenceLength=settings.max_sequence_length,
            )
        return HealthResponse(
            status="ok",
            service="mindmirror-ml-service",
            modelLoaded=True,
            modelType=active_predictor.model_type,
            modelVersion=active_predictor.model_version,
            labelCount=len(EMOTION_LABELS),
            device=active_predictor.device,
            maxSequenceLength=settings.max_sequence_length,
        )

    @app.post(
        "/analyze",
        response_model=AnalyzeResponse,
        dependencies=[Depends(verify_service_key)],
        tags=["Analysis"],
    )
    def analyze(
        payload: AnalyzeRequest,
        settings: Settings = Depends(get_settings),
    ) -> AnalyzeResponse:
        active_predictor: MindMirrorPredictor | None = getattr(app.state, "predictor", None)
        if active_predictor is None or not active_predictor.loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Emotion model is not loaded.",
            )

        total_chars = len(payload.dayText) + len(payload.upsetText) + len(payload.excitingText)
        if total_chars > settings.max_text_length:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Combined input length ({total_chars} chars) exceeds maximum allowed "
                    f"({settings.max_text_length} chars)."
                ),
            )

        result = active_predictor.analyze_journal(
            day_text=payload.dayText,
            upset_text=payload.upsetText,
            exciting_text=payload.excitingText,
        )
        return AnalyzeResponse(**result)

    return app


app = create_app()

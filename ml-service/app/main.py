"""FastAPI application for the MindMirror ML/NLP Emotion & Theme Analysis Service."""

from __future__ import annotations

import logging
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, status

from app.config import Settings, get_settings
from app.constants import EMOTION_LABELS
from app.predict import MindMirrorPredictor
from app.psychometric import (
    PsychometricModel,
    get_question_payload,
    load_psychometric_model,
    score_assessment,
)
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    AssessmentRequest,
    AssessmentResponse,
    HealthResponse,
)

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
    app.state.psy_model = load_psychometric_model(settings.resolve_psychometric_dir())
    yield


def create_app(
    predictor: MindMirrorPredictor | None = None,
    psychometric_model: PsychometricModel | None = None,
) -> FastAPI:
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
        app.state.psy_model = psychometric_model or load_psychometric_model(
            get_settings().resolve_psychometric_dir()
        )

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
        psy_loaded = getattr(app.state, "psy_model", None) is not None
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
                psychometricModelLoaded=psy_loaded,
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
            psychometricModelLoaded=psy_loaded,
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

    # ---- Personality & Behaviour Profile (psychometric assessment) -----------------------

    @app.get("/assessment/questions", dependencies=[Depends(verify_service_key)], tags=["Assessment"])
    def assessment_questions() -> dict:
        """The 30 Likert questions + 3 optional reflection prompts (scale keys are not exposed)."""
        return get_question_payload()

    @app.post(
        "/assessment/score",
        response_model=AssessmentResponse,
        dependencies=[Depends(verify_service_key)],
        tags=["Assessment"],
    )
    def assessment_score(
        payload: AssessmentRequest,
        settings: Settings = Depends(get_settings),
    ) -> AssessmentResponse:
        """Score scales (rule-based), predict the closest profile (trained model) and, if
        reflections were written and the emotion model is up, analyse them. Missing pieces
        degrade gracefully instead of failing the request."""
        total_chars = sum(len(t) for t in payload.descriptive.values())
        if total_chars > settings.max_text_length:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Combined reflection length ({total_chars}) exceeds maximum allowed ({settings.max_text_length}).",
            )
        result = score_assessment(
            payload.responses,
            payload.descriptive,
            model=getattr(app.state, "psy_model", None),
            predictor=getattr(app.state, "predictor", None),
        )
        return AssessmentResponse(**result)

    return app


app = create_app()

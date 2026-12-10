"""Pydantic schemas defining the exact MindMirror ML API request and response contract."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator


class AnalyzeRequest(BaseModel):
    """Input payload accepted by POST /analyze."""

    model_config = ConfigDict(extra="forbid")

    dayText: str = Field(
        default="",
        description="Prompt 1: What did you do today?",
    )
    upsetText: str = Field(
        default="",
        description="Prompt 2 (optional): What upset you?",
    )
    excitingText: str = Field(
        default="",
        description="Prompt 3 (optional): What did you find exciting?",
    )

    @field_validator("dayText", "upsetText", "excitingText", mode="before")
    @classmethod
    def coerce_none_to_empty(cls, value: object) -> str:
        if value is None:
            return ""
        if not isinstance(value, str):
            raise ValueError("Prompt text must be a string.")
        return value


class DetectedEmotionItem(BaseModel):
    label: str
    percentage: float
    totalScore: float
    group: Literal["positive", "negative", "neutral", "unclear"]


class SentenceResultItem(BaseModel):
    promptType: Literal["day", "upset", "exciting"]
    sentenceNo: int
    text: str
    wasChunked: bool = False
    scores: dict[str, float]
    detectedLabels: list[str]


class ToneSplit(BaseModel):
    positive: float
    negative: float
    neutral: float
    unclear: float


class ThemeBreakdown(BaseModel):
    all: list[str]
    day: list[str]
    upset: list[str]
    exciting: list[str]


class SafetyCheckResult(BaseModel):
    crisisKeywordsDetected: bool
    notice: str


class AnalysisMetadata(BaseModel):
    sentenceCount: int
    promptSentenceCounts: dict[str, int]
    answeredPrompts: list[str]
    truncatedChunksCount: int
    experimentalNotice: str


class AnalyzeResponse(BaseModel):
    """Full MindMirror ML analysis response returned by POST /analyze."""

    modelVersion: str
    modelType: str
    status: Literal["ok", "no_clear_result", "no_data"]
    sentenceResults: list[SentenceResultItem]
    emotionPercentages: dict[str, float]
    detectedEmotions: list[DetectedEmotionItem]
    toneSplit: ToneSplit
    happinessIndex: float | None
    tensionSignal: float | None
    themes: ThemeBreakdown
    safetyCheck: SafetyCheckResult
    metadata: AnalysisMetadata


class HealthResponse(BaseModel):
    """Service readiness and model metadata returned by GET /health."""

    status: Literal["ok", "degraded"]
    service: str
    modelLoaded: bool
    modelType: str
    modelVersion: str
    labelCount: int
    device: str
    maxSequenceLength: int
    psychometricModelLoaded: bool = False


# ---------------------------------------------------------------------------------------
# Personality & Behaviour Profile (psychometric assessment) contracts
# GET /assessment/questions, POST /assessment/score
# ---------------------------------------------------------------------------------------


class AssessmentRequest(BaseModel):
    """Likert answers (q01..q30, integers 1-5) + optional free-text reflections (d01..d03)."""

    model_config = ConfigDict(extra="forbid")

    responses: dict[str, StrictInt] = Field(default_factory=dict)
    descriptive: dict[str, str] = Field(default_factory=dict)

    @field_validator("responses")
    @classmethod
    def _check_responses(cls, value: dict[str, int]) -> dict[str, int]:
        from app.psychometric_bank import LIKERT_BY_ID, LIKERT_MAX, LIKERT_MIN

        for qid, ans in value.items():
            if qid not in LIKERT_BY_ID:
                raise ValueError(f"Unknown question id: {qid!r}")
            if not LIKERT_MIN <= ans <= LIKERT_MAX:
                raise ValueError(f"Answer for {qid} must be between {LIKERT_MIN} and {LIKERT_MAX}.")
        return value

    @field_validator("descriptive", mode="before")
    @classmethod
    def _check_descriptive(cls, value: object) -> dict[str, str]:
        from app.psychometric_bank import DESCRIPTIVE_BY_ID, MAX_DESCRIPTIVE_CHARS

        if value is None:
            return {}
        if not isinstance(value, dict):
            raise ValueError("descriptive must be an object keyed by question id.")
        clean: dict[str, str] = {}
        for qid, text in value.items():
            if qid not in DESCRIPTIVE_BY_ID:
                raise ValueError(f"Unknown descriptive question id: {qid!r}")
            if text is None:
                text = ""
            if not isinstance(text, str):
                raise ValueError(f"Answer for {qid} must be a string.")
            if len(text) > MAX_DESCRIPTIVE_CHARS:
                raise ValueError(f"Answer for {qid} exceeds {MAX_DESCRIPTIVE_CHARS} characters.")
            clean[qid] = text
        return clean


class ScaleResult(BaseModel):
    id: str
    name: str
    group: Literal["personality", "behaviour"]
    lowLabel: str
    highLabel: str
    score: float | None
    band: Literal["low", "moderate", "high", "insufficient_data"]
    label: str | None
    summary: str | None
    itemsAnswered: int
    itemsTotal: int


class ProfileAlternative(BaseModel):
    id: str
    name: str
    probability: float


class ProfileResult(BaseModel):
    id: str
    name: str
    tagline: str
    summary: str
    strengths: list[str]
    watchouts: list[str]
    tips: list[str]
    confidence: Literal["clear", "moderate", "mixed"]
    probability: float
    alternatives: list[ProfileAlternative]
    modelVersion: str


class AssessmentHighlight(BaseModel):
    id: str
    name: str
    label: str | None
    score: float | None


class AssessmentTextAnalysis(BaseModel):
    status: str
    modelVersion: str
    happinessIndex: float | None
    tensionSignal: float | None
    toneSplit: ToneSplit
    topEmotions: list[dict[str, object]]
    themes: list[str]
    sentenceCount: int


class AssessmentSafety(BaseModel):
    flagged: bool
    crisisKeywordsDetected: bool
    notice: str


class AssessmentMetadata(BaseModel):
    likertAnswered: int
    likertTotal: int
    descriptiveAnswered: int
    descriptiveTotal: int
    profileModelLoaded: bool
    textAnalysisAvailable: bool
    experimentalNotice: str


class AssessmentResponse(BaseModel):
    assessmentVersion: str
    status: Literal["ok", "insufficient_data"]
    scales: list[ScaleResult]
    highlights: list[AssessmentHighlight]
    profile: ProfileResult | None
    textAnalysis: AssessmentTextAnalysis | None
    safety: AssessmentSafety
    metadata: AssessmentMetadata

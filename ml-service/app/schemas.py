"""Pydantic schemas defining the exact MindMirror ML API request and response contract."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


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

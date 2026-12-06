"""Domain constants for MindMirror 28-label emotion classification, tone groups, and themes."""

from __future__ import annotations

# Exact 28 labels from GoEmotions simplified (27 emotions + neutral), index 0..27
EMOTION_LABELS: tuple[str, ...] = (
    "admiration",
    "amusement",
    "anger",
    "annoyance",
    "approval",
    "caring",
    "confusion",
    "curiosity",
    "desire",
    "disappointment",
    "disapproval",
    "disgust",
    "embarrassment",
    "excitement",
    "fear",
    "gratitude",
    "grief",
    "joy",
    "love",
    "nervousness",
    "optimism",
    "pride",
    "realization",
    "relief",
    "remorse",
    "sadness",
    "surprise",
    "neutral",
)

LABEL_TO_INDEX: dict[str, int] = {label: idx for idx, label in enumerate(EMOTION_LABELS)}

# Tone groups as specified in MindMirror Project Plan Section 4.2
POSITIVE_EMOTIONS: frozenset[str] = frozenset(
    {
        "admiration",
        "amusement",
        "approval",
        "caring",
        "desire",
        "excitement",
        "gratitude",
        "joy",
        "love",
        "optimism",
        "pride",
        "relief",
    }
)

NEGATIVE_EMOTIONS: frozenset[str] = frozenset(
    {
        "anger",
        "annoyance",
        "disappointment",
        "disapproval",
        "disgust",
        "embarrassment",
        "fear",
        "grief",
        "nervousness",
        "remorse",
        "sadness",
    }
)

UNCLEAR_EMOTIONS: frozenset[str] = frozenset(
    {
        "confusion",
        "curiosity",
        "realization",
        "surprise",
    }
)

NEUTRAL_EMOTIONS: frozenset[str] = frozenset({"neutral"})

# Tension signal uses prompt 1 (dayText) unfiltered scores of these 4 labels (Project Plan 4.2)
TENSION_LABELS: tuple[str, ...] = ("nervousness", "fear", "annoyance", "anger")

# Journal prompt types
PROMPT_TYPES: tuple[str, ...] = ("day", "upset", "exciting")

# Theme tags from Project Plan Section 5.3
THEME_TAGS: tuple[str, ...] = (
    "studies",
    "work",
    "sleep",
    "health",
    "family",
    "friends",
    "travel",
    "nature",
    "hobbies",
    "other",
)

# Prototype crisis-language keywords (Project Plan 4.1 & 4.5 - never claims user is safe)
CRISIS_PATTERNS: tuple[str, ...] = (
    r"\bkill\s+myself\b",
    r"\bend\s+my\s+life\b",
    r"\bsuicid(?:e|al)\b",
    r"\bwant\s+to\s+die\b",
    r"\bhurt\s+myself\b",
    r"\bself[- ]?harm\b",
    r"\bno\s+reason\s+to\s+live\b",
    r"\bbetter\s+off\s+dead\b",
)

EXPERIMENTAL_NOTICE = (
    "MindMirror emotion scores, tone splits, Happiness Index, and Tension Signal are "
    "experimental self-awareness indicators and are not clinically validated diagnoses."
)

CRISIS_SUPPORT_NOTICE = (
    "Crisis-language check is a keyword screen only and can miss risk; MindMirror never "
    "determines that a user is safe. Tele MANAS (India): 14416 or 1-800-891-4416."
)


def get_tone_group(label: str) -> str:
    """Return the MindMirror tone group ('positive', 'negative', 'unclear', or 'neutral') for a label."""
    if label in POSITIVE_EMOTIONS:
        return "positive"
    if label in NEGATIVE_EMOTIONS:
        return "negative"
    if label in UNCLEAR_EMOTIONS:
        return "unclear"
    if label in NEUTRAL_EMOTIONS:
        return "neutral"
    raise ValueError(f"Unknown emotion label: {label!r}")

"""Rule-based journal theme tagging for MindMirror."""

from __future__ import annotations

import re

from app.constants import THEME_TAGS

# Keyword patterns per theme (aligned with MindMirror Project Plan Section 5.3)
THEME_KEYWORDS: dict[str, tuple[str, ...]] = {
    "studies": (
        "assignment", "assignments", "exam", "exams", "test", "tests", "marks", "grade",
        "grades", "score", "scores", "class", "classes", "lecture", "lectures", "study",
        "studied", "studying", "revision", "revise", "revising", "homework", "practical",
        "lab", "college", "university", "school", "campus", "semester", "course",
        "professor", "teacher", "classmate", "classmates", "notes", "syllabus", "library",
        "quiz", "thesis", "textbook",
    ),
    "work": (
        "work", "working", "office", "boss", "manager", "colleague", "colleagues",
        "coworker", "coworkers", "team", "meeting", "meetings", "client", "clients",
        "email", "emails", "inbox", "report", "reports", "spreadsheet", "file",
        "presentation", "shift", "salary", "job", "career", "task", "tasks",
        "project", "deadline", "desk", "laptop", "standup", "interview",
    ),
    "sleep": (
        "sleep", "slept", "sleeping", "nap", "napped", "bed", "bedtime", "alarm",
        "insomnia", "tired", "exhausted", "sleepy", "drowsy", "rested", "awake",
        "woke", "wake", "nightmare", "nightmares", "midnight", "late night",
        "overslept", "oversleep", "stayed up", "staying up", "up late", "went to bed",
    ),
    "health": (
        "health", "healthy", "headache", "pain", "ache", "sick", "fever", "cold",
        "cough", "doctor", "hospital", "medicine", "medication", "therapy", "therapist",
        "walk", "walked", "walking", "exercise", "exercised", "workout", "gym", "run",
        "running", "yoga", "stretch", "stretching", "meal", "meals", "breakfast",
        "lunch", "dinner", "eat", "ate", "eating", "water", "hydrate", "stiff",
        "breath", "breathing", "meditate", "meditation", "clinic", "dental",
    ),
    "family": (
        "family", "mother", "mom", "mum", "father", "dad", "parents", "parent",
        "sister", "brother", "sibling", "siblings", "grandmother", "grandfather",
        "grandma", "grandpa", "aunt", "uncle", "cousin", "husband", "wife",
        "spouse", "partner", "child", "children", "son", "daughter", "home",
        "relative", "relatives", "household",
    ),
    "friends": (
        "friend", "friends", "friendship", "buddy", "buddies", "pal", "mate",
        "bestie", "hangout", "hung out", "chat", "chatted", "coffee", "catch up",
        "caught up", "laughed", "party", "invited", "reunion", "roommate",
    ),
    "travel": (
        "travel", "travelled", "traveled", "traveling", "travelling", "trip", "trips",
        "train", "bus", "metro", "auto", "cab", "taxi", "flight", "airport",
        "station", "ticket", "seat", "commute", "traffic", "road", "roads",
        "journey", "drive", "drove", "driving", "ride", "stop", "route",
        "destination", "vacation", "holiday", "luggage", "bag",
    ),
    "nature": (
        "nature", "sunset", "sunrise", "sky", "clouds", "cloud", "rain", "rained",
        "raining", "sunny", "sunlight", "sunshine", "weather", "breeze", "wind",
        "trees", "tree", "park", "garden", "flower", "flowers", "bird", "birds",
        "river", "lake", "ocean", "sea", "beach", "mountain", "mountains",
        "hills", "stars", "moon", "outdoors", "outside", "fresh air",
    ),
    "hobbies": (
        "hobby", "hobbies", "paint", "painting", "painted", "draw", "drawing",
        "sketch", "music", "song", "songs", "guitar", "piano", "sing", "singing",
        "read", "reading", "book", "books", "novel", "cook", "cooking", "baked",
        "baking", "garden", "gardening", "photo", "photography", "camera",
        "game", "games", "gaming", "board game", "craft", "knit", "knitting",
        "write", "writing", "journal", "journaling", "movie", "movies",
    ),
}

_COMPILED_THEME_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    theme: [
        re.compile(rf"\b{re.escape(kw)}\b", flags=re.IGNORECASE)
        for kw in keywords
    ]
    for theme, keywords in THEME_KEYWORDS.items()
}


def detect_themes_for_text(text: str | None, fallback_other: bool = True) -> list[str]:
    """Detect ordered theme tags present in a text block.

    Returns themes sorted by match count descending (ties broken by canonical THEME_TAGS order).
    If text is non-empty and no concrete theme matches and fallback_other is True, returns ['other'].
    If text is empty or whitespace-only, returns [].
    """
    if not text or not text.strip():
        return []

    counts: dict[str, int] = {}
    for theme in THEME_TAGS:
        if theme == "other":
            continue
        patterns = _COMPILED_THEME_PATTERNS[theme]
        hits = sum(len(pat.findall(text)) for pat in patterns)
        if hits > 0:
            counts[theme] = hits

    if not counts:
        return ["other"] if fallback_other else []

    order_index = {t: i for i, t in enumerate(THEME_TAGS)}
    return sorted(counts.keys(), key=lambda t: (-counts[t], order_index[t]))


def tag_journal_themes(
    day_text: str | None = "",
    upset_text: str | None = "",
    exciting_text: str | None = "",
) -> dict[str, list[str]]:
    """Tag themes per prompt and aggregate unique combined themes across the journal."""
    day_themes = detect_themes_for_text(day_text, fallback_other=True)
    upset_themes = detect_themes_for_text(upset_text, fallback_other=True)
    exciting_themes = detect_themes_for_text(exciting_text, fallback_other=True)

    concrete: list[str] = []
    seen: set[str] = set()
    for t in day_themes + upset_themes + exciting_themes:
        if t != "other" and t not in seen:
            seen.add(t)
            concrete.append(t)

    has_any_text = any(bool(t and t.strip()) for t in (day_text, upset_text, exciting_text))
    combined = concrete if concrete else (["other"] if has_any_text else [])

    return {
        "all": combined,
        "day": day_themes,
        "upset": upset_themes,
        "exciting": exciting_themes,
    }

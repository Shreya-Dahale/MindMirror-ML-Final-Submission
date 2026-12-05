"""Text preprocessing, sentence splitting, clause chunking, and negation preservation."""

from __future__ import annotations

import re
from dataclasses import dataclass

# Common abbreviations that should not trigger a sentence split on their trailing period
_ABBREVIATIONS = {
    "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc",
    "e.g", "i.e", "a.m", "p.m", "approx", "dept", "est", "fig", "inc",
    "ltd", "no", "vol", "jan", "feb", "mar", "apr", "jun", "jul", "aug",
    "sep", "sept", "oct", "nov", "dec",
}

_NEGATION_TRIGGERS = frozenset({
    "not", "no", "never", "neither", "nor", "none", "nothing", "nowhere",
    "hardly", "barely", "scarcely", "without", "cannot", "cant", "can't",
    "dont", "don't", "didnt", "didn't", "doesnt", "doesn't", "wont", "won't",
    "wouldnt", "wouldn't", "couldnt", "couldn't", "shouldnt", "shouldn't",
    "isnt", "isn't", "arent", "aren't", "wasnt", "wasn't", "werent", "weren't",
    "havent", "haven't", "hasnt", "hasn't", "hadnt", "hadn't", "aint", "ain't",
})

_CLAUSE_BREAK_CHARS = frozenset({",", ";", ":", ".", "!", "?", "-", "—", "(", ")"})


@dataclass(frozen=True)
class SentenceChunk:
    """Represents a preprocessed sentence (or sub-clause chunk for very long text)."""

    prompt_type: str
    sentence_no: int
    text: str
    was_chunked: bool = False


def normalize_whitespace(text: str | None) -> str:
    """Normalize line endings and collapse repeated inline whitespace without altering punctuation."""
    if not text:
        return ""
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{2,}", "\n", cleaned)
    return cleaned.strip()


def _protect_abbreviations_and_decimals(text: str) -> str:
    """Temporarily replace non-boundary periods (decimals, abbreviations, ellipses) with placeholders."""
    protected = re.sub(r"\.\.\.", "<ELLIPSIS>", text)
    protected = re.sub(r"(?<=\d)\.(?=\d)", "<DECIMAL>", protected)

    # Multi-dot abbreviations like e.g. / i.e. / a.m. / p.m.
    protected = re.sub(
        r"\b(e\.g|i\.e|a\.m|p\.m)\.",
        lambda m: m.group(0).replace(".", "<DOT>"),
        protected,
        flags=re.IGNORECASE,
    )

    def _abbr_repl(match: re.Match[str]) -> str:
        word = match.group(1)
        if word.lower() in _ABBREVIATIONS:
            return f"{word}<DOT>"
        return match.group(0)

    protected = re.sub(r"\b([A-Za-z]+)\.", _abbr_repl, protected)
    return protected


def _restore_placeholders(text: str) -> str:
    return (
        text.replace("<ELLIPSIS>", "...")
        .replace("<DECIMAL>", ".")
        .replace("<DOT>", ".")
    )


def split_sentences(text: str | None) -> list[str]:
    """Split text into sentences while preserving punctuation, contractions, and negation words.

    Handles newlines, multiple punctuation marks (e.g. '?!', '!!'), abbreviations,
    decimals, and ellipses without stripping negation tokens such as 'not', 'never', or 'n't'.
    """
    normalized = normalize_whitespace(text)
    if not normalized:
        return []

    sentences: list[str] = []
    for paragraph in normalized.split("\n"):
        para = paragraph.strip()
        if not para:
            continue

        protected = _protect_abbreviations_and_decimals(para)
        # Split after terminal punctuation (. ! ? or <ELLIPSIS>) followed by whitespace + likely sentence start
        parts = re.split(r"(?<=[.!?])\s+(?=[\"'(\[]?[A-Za-z0-9])", protected)
        # Also split after <ELLIPSIS> when followed by an uppercase letter
        refined: list[str] = []
        for part in parts:
            subparts = re.split(r"(?<=<ELLIPSIS>)\s+(?=[\"'(\[]?[A-Z])", part)
            refined.extend(subparts)

        for raw in refined:
            restored = _restore_placeholders(raw).strip()
            if restored:
                sentences.append(restored)

    return sentences


def chunk_long_sentence(sentence: str, max_words: int = 85, overlap_words: int = 10) -> list[str]:
    """Split an overly long run-on sentence into smaller chunks so transformer truncation does not drop tail text."""
    words = sentence.split()
    if len(words) <= max_words:
        return [sentence]

    # First try splitting on clause boundaries (, ; : —) if chunks remain well-sized
    clauses = [c.strip() for c in re.split(r"(?<=[,;:])\s+", sentence) if c.strip()]
    if len(clauses) > 1:
        merged: list[str] = []
        current: list[str] = []
        current_words = 0
        for clause in clauses:
            cw = len(clause.split())
            if cw > max_words:
                if current:
                    merged.append(" ".join(current))
                    current = []
                    current_words = 0
                merged.extend(_window_split(clause, max_words, overlap_words))
            elif current_words + cw <= max_words:
                current.append(clause)
                current_words += cw
            else:
                merged.append(" ".join(current))
                current = [clause]
                current_words = cw
        if current:
            merged.append(" ".join(current))
        if merged:
            return merged

    return _window_split(sentence, max_words, overlap_words)


def _window_split(text: str, max_words: int, overlap_words: int) -> list[str]:
    words = text.split()
    if len(words) <= max_words:
        return [text]
    step = max(1, max_words - overlap_words)
    chunks: list[str] = []
    for start in range(0, len(words), step):
        piece = " ".join(words[start : start + max_words])
        chunks.append(piece)
        if start + max_words >= len(words):
            break
    return chunks


def extract_prompt_sentences(
    day_text: str | None = "",
    upset_text: str | None = "",
    exciting_text: str | None = "",
    max_words_per_chunk: int = 85,
) -> list[SentenceChunk]:
    """Split all provided journal prompts into ordered SentenceChunk items."""
    chunks: list[SentenceChunk] = []
    prompt_map = (
        ("day", day_text),
        ("upset", upset_text),
        ("exciting", exciting_text),
    )
    for prompt_type, raw_text in prompt_map:
        sentences = split_sentences(raw_text)
        sentence_no = 0
        for sent in sentences:
            subchunks = chunk_long_sentence(sent, max_words=max_words_per_chunk)
            was_chunked = len(subchunks) > 1
            for sub in subchunks:
                sentence_no += 1
                chunks.append(
                    SentenceChunk(
                        prompt_type=prompt_type,
                        sentence_no=sentence_no,
                        text=sub,
                        was_chunked=was_chunked,
                    )
                )
    return chunks


def negation_aware_tfidf_text(text: str) -> str:
    """Create a negation-enriched representation for classical TF-IDF models.

    Preserves the original words (including negation words and contractions) AND
    appends scoped `NOT_<token>` features for up to 3 tokens following a negation
    trigger until clause punctuation, preventing 'not happy' from matching 'happy' alone.
    """
    normalized = normalize_whitespace(text)
    if not normalized:
        return ""

    tokens = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?|[.,!?;:\-—]", normalized)
    neg_tags: list[str] = []
    neg_window = 0

    for tok in tokens:
        if tok in _CLAUSE_BREAK_CHARS:
            neg_window = 0
            continue
        low = tok.lower()
        if low in _NEGATION_TRIGGERS or low.endswith("n't"):
            neg_window = 3
            neg_tags.append(f"NEG_TRIGGER_{low.replace(chr(39), '')}")
            continue
        if neg_window > 0:
            neg_tags.append(f"NOT_{low}")
            neg_window -= 1

    if not neg_tags:
        return normalized
    return f"{normalized} {' '.join(neg_tags)}"

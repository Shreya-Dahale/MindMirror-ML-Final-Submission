"""Unit tests for sentence splitting, negation preservation, and long text chunking."""

from app.preprocess import (
    chunk_long_sentence,
    extract_prompt_sentences,
    negation_aware_tfidf_text,
    split_sentences,
)


def test_split_sentences_preserves_punctuation_and_negation():
    text = (
        "Today I woke up early. I did not mind walking in the rain! "
        "Why didn't the train arrive on time? Everything felt okay..."
    )
    sentences = split_sentences(text)
    assert len(sentences) == 4
    assert sentences[0] == "Today I woke up early."
    assert sentences[1] == "I did not mind walking in the rain!"
    assert "not" in sentences[1]
    assert sentences[2] == "Why didn't the train arrive on time?"
    assert "didn't" in sentences[2]
    assert sentences[3] == "Everything felt okay..."


def test_split_sentences_handles_abbreviations_and_decimals():
    text = "Dr. Sharma said my sleep averaged 6.5 hours, e.g. on weekdays. That felt tiring."
    sentences = split_sentences(text)
    assert len(sentences) == 2
    assert sentences[0].startswith("Dr. Sharma")
    assert "6.5" in sentences[0]
    assert sentences[1] == "That felt tiring."


def test_split_sentences_handles_empty_and_whitespace():
    assert split_sentences("") == []
    assert split_sentences("   \n\t  ") == []
    assert split_sentences(None) == []


def test_chunk_long_sentence_splits_long_runon_text():
    long_sentence = " ".join(["work"] * 200)
    chunks = chunk_long_sentence(long_sentence, max_words=80, overlap_words=10)
    assert len(chunks) >= 3
    assert all(len(c.split()) <= 80 for c in chunks)


def test_extract_prompt_sentences_orders_all_prompts():
    chunks = extract_prompt_sentences(
        day_text="I went to class. I took notes.",
        upset_text="I missed my bus.",
        exciting_text="",
    )
    assert len(chunks) == 3
    assert [(c.prompt_type, c.sentence_no) for c in chunks] == [
        ("day", 1),
        ("day", 2),
        ("upset", 1),
    ]


def test_negation_aware_tfidf_adds_scoped_not_tokens():
    pos_text = negation_aware_tfidf_text("I felt happy today.")
    neg_text = negation_aware_tfidf_text("I did not feel happy today.")
    assert "NOT_happy" not in pos_text
    assert "NOT_feel" in neg_text
    assert "NOT_happy" in neg_text
    assert "not" in neg_text.lower()

"""Unit tests for MindMirror rule-based journal theme tagging."""

from app.themes import detect_themes_for_text, tag_journal_themes


def test_detect_themes_identifies_multiple_themes():
    text = "I stayed up late revising for my exam and missed the morning train to college."
    themes = detect_themes_for_text(text)
    assert "studies" in themes
    assert "travel" in themes
    assert "sleep" in themes


def test_detect_themes_falls_back_to_other_for_unmatched_nonempty_text():
    themes = detect_themes_for_text("Something abstract happened today.")
    assert themes == ["other"]


def test_detect_themes_returns_empty_for_empty_text():
    assert detect_themes_for_text("") == []
    assert detect_themes_for_text("   ") == []


def test_tag_journal_themes_combines_prompts_without_duplicates():
    result = tag_journal_themes(
        day_text="My boss sent an urgent spreadsheet report at work.",
        upset_text="The office deadline stressed me out.",
        exciting_text="We admired the sunset in the park.",
    )
    assert "work" in result["day"]
    assert "work" in result["upset"]
    assert "nature" in result["exciting"]
    assert result["all"] == ["work", "nature"]

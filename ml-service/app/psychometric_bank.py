"""MindMirror Personality & Behaviour Profile (psychometric assessment) - question bank v1.

Structure
---------
* 30 Likert items (1 = Strongly disagree ... 5 = Strongly agree), 10 scales x 3 items.
* 5 personality scales (Big-Five-style): Openness, Conscientiousness, Extraversion,
  Agreeableness, Emotional Stability.
* 5 behaviour-style scales: Impulsivity, Procrastination, Active Coping, Avoidant Coping,
  Help-Seeking.
* Each scale has 2 forward-keyed and 1 reverse-keyed item (reduces yes-saying bias).
* Items are shown interleaved so the scale being measured is not obvious.
* 3 optional free-text reflection prompts. They are analysed by the existing journal NLP
  pipeline (emotions / tone / themes) and screened for crisis language. They do not change
  the scale scores.

All wording is original to MindMirror. The constructs follow well-known public models
(Big Five; coping and self-regulation research) but this is NOT a validated clinical or
hiring instrument. Scores describe tendencies, not fixed traits, and make no diagnosis.
"""

from __future__ import annotations

from typing import TypedDict

ASSESSMENT_VERSION = "mindmirror-personality-behaviour-v1.0.0"

LIKERT_MIN = 1
LIKERT_MAX = 5
LIKERT_SCALE: tuple[dict[str, object], ...] = (
    {"value": 1, "label": "Strongly disagree"},
    {"value": 2, "label": "Disagree"},
    {"value": 3, "label": "Neutral"},
    {"value": 4, "label": "Agree"},
    {"value": 5, "label": "Strongly agree"},
)

ASSESSMENT_NOTICE = (
    "This personality and behaviour profile is an experimental self-reflection tool. It "
    "describes tendencies, not fixed traits. It is not a clinical test, does not diagnose "
    "any condition, and should not be used for hiring or other high-stakes decisions."
)

# Behavioural scales (grouped for display) vs personality scales
GROUP_PERSONALITY = "personality"
GROUP_BEHAVIOUR = "behaviour"


class Scale(TypedDict):
    id: str
    name: str
    group: str
    low: str   # what a LOW score looks like (neutral wording, never a "bad" label)
    high: str  # what a HIGH score looks like
    summary_low: str
    summary_high: str


SCALES: tuple[Scale, ...] = (
    {"id": "openness", "name": "Openness", "group": GROUP_PERSONALITY,
     "low": "Practical", "high": "Curious",
     "summary_low": "You tend to prefer the familiar and the proven, and you like knowing what to expect.",
     "summary_high": "You tend to enjoy new ideas, experiences and ways of doing things."},
    {"id": "conscientiousness", "name": "Conscientiousness", "group": GROUP_PERSONALITY,
     "low": "Flexible", "high": "Organised",
     "summary_low": "You tend to stay flexible and spontaneous rather than following tight plans.",
     "summary_high": "You tend to plan ahead, stay organised and follow through on commitments."},
    {"id": "extraversion", "name": "Extraversion", "group": GROUP_PERSONALITY,
     "low": "Reserved", "high": "Outgoing",
     "summary_low": "You tend to recharge alone or in small settings and think before you speak.",
     "summary_high": "You tend to gain energy from people and enjoy being socially active."},
    {"id": "agreeableness", "name": "Agreeableness", "group": GROUP_PERSONALITY,
     "low": "Direct", "high": "Warm",
     "summary_low": "You tend to be direct and put your own position first when it matters.",
     "summary_high": "You tend to be considerate, cooperative and quick to help others."},
    {"id": "stability", "name": "Emotional Stability", "group": GROUP_PERSONALITY,
     "low": "Sensitive", "high": "Steady",
     "summary_low": "You tend to feel things deeply and may notice stress and worry more easily.",
     "summary_high": "You tend to stay calm under pressure and recover quickly from upsets."},
    {"id": "impulsivity", "name": "Impulsivity", "group": GROUP_BEHAVIOUR,
     "low": "Deliberate", "high": "Spontaneous",
     "summary_low": "You tend to weigh decisions carefully before acting.",
     "summary_high": "You tend to act on the moment and make quick decisions."},
    {"id": "procrastination", "name": "Procrastination", "group": GROUP_BEHAVIOUR,
     "low": "Early starter", "high": "Last-minute",
     "summary_low": "You tend to begin tasks early and keep ahead of deadlines.",
     "summary_high": "You tend to delay starting tasks and work best close to deadlines."},
    {"id": "active_coping", "name": "Active Coping", "group": GROUP_BEHAVIOUR,
     "low": "Wait-and-see", "high": "Problem-solving",
     "summary_low": "Under stress you tend to hold back and let things settle before acting.",
     "summary_high": "Under stress you tend to make a plan and act on what you can change."},
    {"id": "avoidant_coping", "name": "Avoidant Coping", "group": GROUP_BEHAVIOUR,
     "low": "Face-it", "high": "Step-back",
     "summary_low": "You tend to face uncomfortable situations rather than steer around them.",
     "summary_high": "You tend to step away or distract yourself when something is stressful."},
    {"id": "help_seeking", "name": "Help-Seeking", "group": GROUP_BEHAVIOUR,
     "low": "Self-reliant", "high": "Reaches out",
     "summary_low": "You tend to handle difficulties on your own.",
     "summary_high": "You tend to turn to others for advice and support when you need it."},
)

SCALE_IDS: tuple[str, ...] = tuple(s["id"] for s in SCALES)
SCALE_BY_ID: dict[str, Scale] = {s["id"]: s for s in SCALES}
PERSONALITY_IDS: tuple[str, ...] = tuple(s["id"] for s in SCALES if s["group"] == GROUP_PERSONALITY)
BEHAVIOUR_IDS: tuple[str, ...] = tuple(s["id"] for s in SCALES if s["group"] == GROUP_BEHAVIOUR)

# (scale id, text, reverse)  - 3 per scale: [forward, forward, reverse]
_ITEM_SOURCE: dict[str, tuple[tuple[str, bool], ...]] = {
    "openness": (
        ("I enjoy trying new things, even when I'm not sure how they will turn out.", False),
        ("I like exploring ideas that have no obvious practical use.", False),
        ("I prefer sticking with what I already know over experimenting.", True),
    ),
    "conscientiousness": (
        ("I keep my things and my schedule organised.", False),
        ("I follow through on what I commit to, even when it gets tedious.", False),
        ("I often leave tasks half-finished.", True),
    ),
    "extraversion": (
        ("I feel energised after spending time with a group of people.", False),
        ("I find it easy to start conversations with people I don't know.", False),
        ("I need a lot of time alone to feel like myself again.", True),
    ),
    "agreeableness": (
        ("I go out of my way to help others, even when it is inconvenient.", False),
        ("In a disagreement, I try to see things from the other person's point of view.", False),
        ("I tend to put my own interests ahead of other people's.", True),
    ),
    "stability": (
        ("I stay fairly calm when things don't go as planned.", False),
        ("I bounce back quickly after something upsets me.", False),
        ("Small worries tend to snowball in my mind.", True),
    ),
    "impulsivity": (
        ("I act on impulse and think about the consequences later.", False),
        ("I commit to things or buy things on the spur of the moment.", False),
        ("I think carefully before making a decision.", True),
    ),
    "procrastination": (
        ("I put tasks off until the deadline is close.", False),
        ("I start things late even when I know I should begin earlier.", False),
        ("I begin important tasks as soon as I get them.", True),
    ),
    "active_coping": (
        ("When I face a problem, I make a plan and work through it step by step.", False),
        ("Under stress, I focus on what I can actually change.", False),
        ("When things get hard, I mostly wait and hope they sort themselves out.", True),
    ),
    "avoidant_coping": (
        ("When I'm stressed, I avoid thinking about what is bothering me.", False),
        ("I distract myself (screens, snacks, sleep) instead of dealing with a problem.", False),
        ("I face uncomfortable situations rather than steer clear of them.", True),
    ),
    "help_seeking": (
        ("When I'm struggling, I reach out to someone I trust.", False),
        ("I ask for advice or help when I need it.", False),
        ("I would rather handle my problems completely on my own.", True),
    ),
}


class LikertItem(TypedDict):
    id: str
    scale: str
    text: str
    reverse: bool


def _build_items() -> tuple[LikertItem, ...]:
    """Interleave scales so neighbouring questions never measure the same thing."""
    scale_order = ("openness", "procrastination", "extraversion", "active_coping", "stability",
                   "help_seeking", "conscientiousness", "avoidant_coping", "agreeableness", "impulsivity")
    items: list[LikertItem] = []
    n = 0
    for slot in range(3):
        for pos, scale_id in enumerate(scale_order):
            text, reverse = _ITEM_SOURCE[scale_id][(slot + pos) % 3]
            n += 1
            items.append({"id": f"q{n:02d}", "scale": scale_id, "text": text, "reverse": reverse})
    return tuple(items)


LIKERT_ITEMS: tuple[LikertItem, ...] = _build_items()
LIKERT_BY_ID: dict[str, LikertItem] = {i["id"]: i for i in LIKERT_ITEMS}
ITEM_IDS: tuple[str, ...] = tuple(i["id"] for i in LIKERT_ITEMS)


class DescriptiveItem(TypedDict):
    id: str
    text: str
    maps_to: str  # analyze_journal slot: day | upset | exciting
    placeholder: str


DESCRIPTIVE_ITEMS: tuple[DescriptiveItem, ...] = (
    {"id": "d01", "maps_to": "upset",
     "text": "Describe a recent time you faced a challenge or felt stressed. What did you do?",
     "placeholder": "What happened, how you reacted, what helped or didn't..."},
    {"id": "d02", "maps_to": "day",
     "text": "How would a close friend describe your personality?",
     "placeholder": "A few traits or habits they would mention..."},
    {"id": "d03", "maps_to": "exciting",
     "text": "What kinds of moments or activities make you feel most like yourself?",
     "placeholder": "Places, people, hobbies, routines..."},
)
DESCRIPTIVE_BY_ID: dict[str, DescriptiveItem] = {i["id"]: i for i in DESCRIPTIVE_ITEMS}
MAX_DESCRIPTIVE_CHARS = 2000


class Archetype(TypedDict):
    id: str
    name: str
    tagline: str
    summary: str
    strengths: list[str]
    watchouts: list[str]
    tips: list[str]


# Eight reflection "profiles". They are descriptive groupings of common trait combinations,
# not diagnoses, and everyone is a blend. The classifier predicts the closest match.
ARCHETYPES: tuple[Archetype, ...] = (
    {"id": "steady_planner", "name": "Steady Planner", "tagline": "Calm, organised, dependable",
     "summary": "You like structure and follow-through, and you keep your cool when plans change.",
     "strengths": ["Reliable under pressure", "Good at routines and long-term goals", "Keeps a level head"],
     "watchouts": ["Can resist change", "May overlook the need for rest and play"],
     "tips": ["Schedule one unplanned, just-for-fun block each week", "Review goals monthly, not daily", "Share your planning habits with someone who struggles with them"]},
    {"id": "curious_explorer", "name": "Curious Explorer", "tagline": "Inventive, social, always learning",
     "summary": "You are drawn to new ideas and experiences and bring energy to the people around you.",
     "strengths": ["Creative problem-solving", "Adapts quickly to change", "Makes learning feel fun"],
     "watchouts": ["Can start more than you finish", "May get bored by routine"],
     "tips": ["Pick one project to finish before starting the next", "Use a simple weekly checklist", "Pair new interests with a small, fixed routine"]},
    {"id": "social_connector", "name": "Social Connector", "tagline": "Warm, outgoing, people-first",
     "summary": "You gain energy from people and naturally build trust, cooperation and community.",
     "strengths": ["Builds friendships easily", "Good at supporting others", "Brings people together"],
     "watchouts": ["May say yes too often", "Can feel drained when alone for long"],
     "tips": ["Practise a kind 'not right now'", "Protect a little quiet time each day", "Check in on your own feelings, not just others'"]},
    {"id": "quiet_reflector", "name": "Quiet Reflector", "tagline": "Thoughtful, reserved, inward-looking",
     "summary": "You think things through, value depth over breadth, and recharge in calm settings.",
     "strengths": ["Deep focus and reflection", "Thoughtful listener", "Notices details others miss"],
     "watchouts": ["May keep thoughts to yourself", "Can underuse your support network"],
     "tips": ["Share one thought a day with someone you trust", "Journal first, then speak", "Plan social time in small, low-pressure doses"]},
    {"id": "driven_achiever", "name": "Driven Achiever", "tagline": "Focused, energetic, goal-oriented",
     "summary": "You set high standards, work hard and enjoy moving things forward with confidence.",
     "strengths": ["Strong follow-through", "Confident and decisive", "Motivates progress"],
     "watchouts": ["Can come across as blunt", "May skip rest and others' feelings when busy"],
     "tips": ["Ask for input before deciding on shared work", "Schedule recovery like any other task", "Celebrate progress, not only results"]},
    {"id": "sensitive_empath", "name": "Sensitive Empath", "tagline": "Caring, perceptive, deeply feeling",
     "summary": "You pick up on other people's feelings and care a lot, and you feel stress deeply too.",
     "strengths": ["Strong empathy", "Loyal and supportive", "Emotionally aware"],
     "watchouts": ["May absorb other people's stress", "Worries can snowball when you are tired"],
     "tips": ["Name feelings in a short daily note", "Set a limit on how much you carry for others", "Try a short breathing or walking break when worry builds"]},
    {"id": "free_spirit", "name": "Free Spirit", "tagline": "Spontaneous, imaginative, flexible",
     "summary": "You prefer freedom and variety, act on inspiration and are open to new paths.",
     "strengths": ["Imaginative and adaptable", "Comfortable with uncertainty", "Brings fresh energy"],
     "watchouts": ["Deadlines and routines can slip", "Impulsive choices may need a second look"],
     "tips": ["Use one anchor habit (a fixed wake-up time)", "Wait 24 hours before big spending or commitments", "Break big tasks into tiny first steps"]},
    {"id": "cautious_perfectionist", "name": "Cautious Perfectionist", "tagline": "Conscientious, careful, self-critical",
     "summary": "You care about doing things well and think ahead, but you can be hard on yourself.",
     "strengths": ["High standards and care", "Thorough and prepared", "Takes responsibility seriously"],
     "watchouts": ["Worry about mistakes can drain energy", "May overwork or delay finishing"],
     "tips": ["Define 'good enough' before you start", "Set a time limit for checking work", "Talk to yourself as you would to a friend"]},
)
ARCHETYPE_IDS: tuple[str, ...] = tuple(a["id"] for a in ARCHETYPES)
ARCHETYPE_BY_ID: dict[str, Archetype] = {a["id"]: a for a in ARCHETYPES}

# Prototype trait profiles (z-scores for O, C, E, A, S) used ONLY by the synthetic-data
# generator (data/generate_psychometric_dataset.py) to create labelled training respondents.
PROTOTYPES: dict[str, tuple[float, float, float, float, float]] = {
    "steady_planner":         (0.0,  1.2,  0.0,  0.3,  0.8),
    "curious_explorer":       (1.2, -0.2,  0.5,  0.0,  0.2),
    "social_connector":       (0.0,  0.0,  1.2,  0.9,  0.3),
    "quiet_reflector":        (0.5,  0.2, -1.2,  0.2,  0.0),
    "driven_achiever":        (0.2,  1.2,  0.6, -0.7,  0.3),
    "sensitive_empath":       (0.4,  0.0, -0.3,  1.2, -1.0),
    "free_spirit":            (0.9, -1.1,  0.4,  0.0,  0.0),
    "cautious_perfectionist": (-0.1, 0.9, -0.3,  0.0, -1.1),
}

# Items per scale used by the scorer / generator
ITEMS_BY_SCALE: dict[str, list[LikertItem]] = {
    sid: [i for i in LIKERT_ITEMS if i["scale"] == sid] for sid in SCALE_IDS
}


def _self_check() -> None:
    assert len(LIKERT_ITEMS) == 30
    assert len({i["id"] for i in LIKERT_ITEMS}) == 30
    assert set(SCALE_IDS) == {i["scale"] for i in LIKERT_ITEMS}
    for sid in SCALE_IDS:
        its = ITEMS_BY_SCALE[sid]
        assert len(its) == 3 and sum(i["reverse"] for i in its) == 1, sid
    for a, b in zip(LIKERT_ITEMS, LIKERT_ITEMS[1:]):
        assert a["scale"] != b["scale"], "adjacent items must measure different scales"
    assert set(PROTOTYPES) == set(ARCHETYPE_IDS)


_self_check()

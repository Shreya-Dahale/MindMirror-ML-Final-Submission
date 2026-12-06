import { CRISIS_SUPPORT_NOTICE } from "./safety.js";

export const SUGGESTION_CATALOG = {
  CRISIS_SUPPORT: {
    ruleId: "CRISIS_SUPPORT",
    priority: 1,
    message:
      "If you are going through a difficult or overwhelming moment, please reach out to someone you trust or call Tele MANAS (14416 or 1-800-891-4416). If you are in immediate danger, contact local emergency services right away.",
    source: "Project Plan Section 4.5 & PIB Tele MANAS [10]",
  },
  TENSION_HIGH_3_IN_7: {
    ruleId: "TENSION_HIGH_3_IN_7",
    priority: 10,
    message:
      "Your recent entries showed elevated tension on several days. Consider taking a short break, writing down one small manageable next task, or checking in with someone you trust.",
    source: "Project Plan Section 4.5 (adapted from WHO Doing What Matters in Times of Stress principles)",
  },
  HAPPINESS_DOWN_10_WOW: {
    ruleId: "HAPPINESS_DOWN_10_WOW",
    priority: 20,
    message:
      "Your experimental Happiness Index is lower than last week. Take a quiet moment to ask yourself: “What has felt different this week?”",
    source: "Project Plan Section 4.5",
  },
  SLEEP_UPSET_RECURRING: {
    ruleId: "SLEEP_UPSET_RECURRING",
    priority: 30,
    message:
      "Sleep came up in difficult moments on several recent days. Noting your sleep and wake times for a few days may help spot patterns; consider consulting a healthcare professional if sleep issues continue.",
    source: "Project Plan Section 4.5",
  },
  POSITIVE_THEME_RECURRING: {
    ruleId: "POSITIVE_THEME_RECURRING",
    priority: 40,
    message:
      "You often mention this as something exciting. Could you make a little time for it again over the next few days?",
    source: "Project Plan Section 4.5",
  },
  NOT_ENOUGH_DATA: {
    ruleId: "NOT_ENOUGH_DATA",
    priority: 99,
    message: "Add a few more entries to see a pattern.",
    source: "Project Plan Section 4.5",
  },
};

export function evaluateSuggestions({ summary, recentCrisisDetected = false }) {
  // Priority 1: Crisis-language check overrides ordinary suggestions (Project Plan 4.5)
  if (recentCrisisDetected) {
    return [
      {
        ...SUGGESTION_CATALOG.CRISIS_SUPPORT,
        reason: `Crisis-language keyword screen triggered. ${CRISIS_SUPPORT_NOTICE}`,
      },
    ];
  }

  const candidates = [];

  if ((summary.highTensionDaysLast7 || 0) >= 3) {
    candidates.push({
      ...SUGGESTION_CATALOG.TENSION_HIGH_3_IN_7,
      reason: `Tension Signal was 60 or higher on ${summary.highTensionDaysLast7} of the last 7 days.`,
    });
  }

  if (
    summary.trend?.eligible &&
    typeof summary.trend.delta === "number" &&
    summary.trend.delta <= -10
  ) {
    candidates.push({
      ...SUGGESTION_CATALOG.HAPPINESS_DOWN_10_WOW,
      reason: `7-day average Happiness Index changed by ${summary.trend.delta} points compared to the prior week (${summary.trend.previousWeekHappiness} → ${summary.trend.currentWeekHappiness}).`,
    });
  }

  const sleepUpset = (summary.recurringThemes?.possibleDifficultMomentThemes || []).find(
    (t) => t.theme === "sleep"
  );
  if (sleepUpset) {
    candidates.push({
      ...SUGGESTION_CATALOG.SLEEP_UPSET_RECURRING,
      reason: `The theme "sleep" appeared in Prompt 2 ("What upset you?") on ${sleepUpset.dayCount} days in the last 14 days (labelled as a possible difficult-moment theme).`,
    });
  }

  const topPositive = (summary.recurringThemes?.positiveMomentThemes || [])[0];
  if (topPositive) {
    candidates.push({
      ...SUGGESTION_CATALOG.POSITIVE_THEME_RECURRING,
      message: `You often mention "${topPositive.theme}" as exciting. Could you make time for it again?`,
      reason: `The theme "${topPositive.theme}" appeared in Prompt 3 ("What did you find exciting?") on ${topPositive.dayCount} days in the last 14 days.`,
    });
  }

  candidates.sort((a, b) => a.priority - b.priority);

  // Show at most 2 ordinary suggestions at a time (Project Plan 4.5)
  if (candidates.length > 0) {
    return candidates.slice(0, 2);
  }

  return [
    {
      ...SUGGESTION_CATALOG.NOT_ENOUGH_DATA,
      reason:
        "Patterns and rule-based suggestions unlock after a few days of entries (e.g., 3+ days in a 7- or 14-day window).",
    },
  ];
}

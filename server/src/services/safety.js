export const CRISIS_SUPPORT_NOTICE =
  "Crisis-language check is a keyword screen only and can miss risk; MindMirror never determines that a user is safe. Tele MANAS (India): 14416 or 1-800-891-4416.";

export const EXPERIMENTAL_NOTICE =
  "MindMirror emotion scores, tone splits, Happiness Index, and Tension Signal are experimental self-awareness indicators and are not clinically validated diagnoses.";

const CRISIS_PATTERNS = [
  /\bkill\s+myself\b/i,
  /\bend\s+my\s+life\b/i,
  /\bsuicid(?:e|al)\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bhurt\s+myself\b/i,
  /\bself[- ]?harm\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+dead\b/i,
];

export function checkCrisisLanguage({ dayText = "", upsetText = "", excitingText = "" }) {
  const combined = [dayText, upsetText, excitingText]
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter(Boolean)
    .join(" \n ");

  const crisisKeywordsDetected = combined
    ? CRISIS_PATTERNS.some((pattern) => pattern.test(combined))
    : false;

  return {
    crisisKeywordsDetected,
    notice: CRISIS_SUPPORT_NOTICE,
  };
}

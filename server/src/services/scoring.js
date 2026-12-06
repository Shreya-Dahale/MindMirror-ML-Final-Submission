export const WHO5_VERSION = "WHO-5-2024";

export const WHO5_ATTRIBUTION =
  "World Health Organization. The World Health Organization-Five Well-Being Index (WHO-5). Geneva: World Health Organization; 2024. License: CC-BY-NC-SA 3.0 IGO.";

export const WHO5_STATEMENTS = [
  "I have felt cheerful and in good spirits",
  "I have felt calm and relaxed",
  "I have felt active and vigorous",
  "I woke up feeling fresh and rested",
  "My daily life has been filled with things that interest me",
];

export const WHO5_OPTIONS = [
  { label: "All of the time", value: 5 },
  { label: "Most of the time", value: 4 },
  { label: "More than half of the time", value: 3 },
  { label: "Less than half of the time", value: 2 },
  { label: "Some of the time", value: 1 },
  { label: "At no time", value: 0 },
];

export function scoreWho5(answers) {
  if (!Array.isArray(answers) || answers.length !== 5) {
    throw new Error("All 5 WHO-5 statements must be answered.");
  }
  for (const val of answers) {
    if (!Number.isInteger(val) || val < 0 || val > 5) {
      throw new Error("Each WHO-5 answer must be an integer between 0 and 5.");
    }
  }
  const rawScore = answers.reduce((sum, val) => sum + val, 0);
  const percentageScore = rawScore * 4;
  const belowCutoff = percentageScore < 50;

  return {
    rawScore,
    percentageScore,
    belowCutoff,
    questionnaireVersion: WHO5_VERSION,
    guidance: belowCutoff
      ? "A score below 50 has been suggested as a cut-off for poor well-being and a reason for further assessment. Consider speaking with a mental health professional. This is not a diagnosis."
      : "Your WHO-5 score reflects your self-reported well-being over the last two weeks. Because the items cover two weeks, retaking after about 14 days is most useful.",
    attribution: WHO5_ATTRIBUTION,
  };
}

// Fictional Personality & Behaviour Profile used only by "Load fictional sample history".
// Never real data. Mirrors the shape returned by the ML service (/assessment/score).
const S = (id, name, group, lowLabel, highLabel, score, summaryLow, summaryHigh) => {
  const band = score < 35 ? "low" : score > 65 ? "high" : "moderate";
  return {
    id, name, group, lowLabel, highLabel, score, band,
    label: band === "low" ? lowLabel : band === "high" ? highLabel : "Balanced",
    summary:
      band === "low" ? summaryLow
        : band === "high" ? summaryHigh
          : `You sit between ${lowLabel.toLowerCase()} and ${highLabel.toLowerCase()}, flexing both ways.`,
    itemsAnswered: 3, itemsTotal: 3,
  };
};

export function buildSampleAssessment() {
  const scales = [
    S("openness", "Openness", "personality", "Practical", "Curious", 75, "You tend to prefer the familiar and the proven.", "You tend to enjoy new ideas, experiences and ways of doing things."),
    S("conscientiousness", "Conscientiousness", "personality", "Flexible", "Organised", 50, "You tend to stay flexible and spontaneous.", "You tend to plan ahead and follow through."),
    S("extraversion", "Extraversion", "personality", "Reserved", "Outgoing", 67, "You tend to recharge alone or in small settings.", "You tend to gain energy from people and enjoy being socially active."),
    S("agreeableness", "Agreeableness", "personality", "Direct", "Warm", 58, "You tend to be direct.", "You tend to be considerate and cooperative."),
    S("stability", "Emotional Stability", "personality", "Sensitive", "Steady", 42, "You tend to feel things deeply.", "You tend to stay calm under pressure."),
    S("impulsivity", "Impulsivity", "behaviour", "Deliberate", "Spontaneous", 58, "You tend to weigh decisions carefully.", "You tend to act on the moment."),
    S("procrastination", "Procrastination", "behaviour", "Early starter", "Last-minute", 67, "You tend to begin tasks early.", "You tend to delay starting tasks and work best close to deadlines."),
    S("active_coping", "Active Coping", "behaviour", "Wait-and-see", "Problem-solving", 58, "You tend to hold back under stress.", "You tend to make a plan and act on what you can change."),
    S("avoidant_coping", "Avoidant Coping", "behaviour", "Face-it", "Step-back", 33, "You tend to face uncomfortable situations.", "You tend to step away when something is stressful."),
    S("help_seeking", "Help-Seeking", "behaviour", "Self-reliant", "Reaches out", 75, "You tend to handle difficulties on your own.", "You tend to turn to others for advice and support."),
  ];
  return {
    assessmentVersion: "mindmirror-personality-behaviour-v1.0.0",
    status: "ok",
    responses: {},
    scales,
    highlights: [
      { id: "openness", name: "Openness", label: "Curious", score: 75 },
      { id: "help_seeking", name: "Help-Seeking", label: "Reaches out", score: 75 },
      { id: "extraversion", name: "Extraversion", label: "Outgoing", score: 67 },
    ],
    profile: {
      id: "curious_explorer",
      name: "Curious Explorer",
      tagline: "Inventive, social, always learning",
      summary: "You are drawn to new ideas and experiences and bring energy to the people around you.",
      strengths: ["Creative problem-solving", "Adapts quickly to change", "Makes learning feel fun"],
      watchouts: ["Can start more than you finish", "May get bored by routine"],
      tips: ["Pick one project to finish before starting the next", "Use a simple weekly checklist", "Pair new interests with a small, fixed routine"],
      confidence: "moderate",
      probability: 0.52,
      alternatives: [
        { id: "social_connector", name: "Social Connector", probability: 0.22 },
        { id: "free_spirit", name: "Free Spirit", probability: 0.12 },
      ],
      modelVersion: "sample-demo",
    },
    textAnalysis: null,
    safety: { flagged: false, crisisKeywordsDetected: false, notice: "" },
    metadata: { sample: true, likertAnswered: 30, likertTotal: 30, profileModelLoaded: true, textAnalysisAvailable: false },
  };
}

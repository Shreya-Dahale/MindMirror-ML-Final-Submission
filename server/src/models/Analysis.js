import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    journalId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["ok", "no_clear_result", "no_data"],
      required: true,
    },
    sentenceResults: { type: Array, default: [] },
    detectedEmotions: { type: Array, default: [] },
    emotionPercentages: { type: mongoose.Schema.Types.Mixed, default: {} },
    toneSplit: { type: mongoose.Schema.Types.Mixed, default: {} },
    happinessIndex: { type: Number, default: null },
    tensionSignal: { type: Number, default: null },
    themes: { type: mongoose.Schema.Types.Mixed, default: { all: [], day: [], upset: [], exciting: [] } },
    safetyCheck: { type: mongoose.Schema.Types.Mixed, default: { crisisKeywordsDetected: false, notice: "" } },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    modelVersion: { type: String, default: "unknown" },
    modelType: { type: String, default: "transformer" },
    analysedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const AnalysisModel =
  mongoose.models.Analysis || mongoose.model("Analysis", analysisSchema);

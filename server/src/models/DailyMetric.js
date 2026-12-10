import mongoose from "mongoose";

const dailyMetricSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    localDate: { type: String, required: true },
    journalCount: { type: Number, default: 0 },
    validAnalysisCount: { type: Number, default: 0 },
    emotionPercentages: { type: mongoose.Schema.Types.Mixed, default: {} },
    toneSplit: {
      type: mongoose.Schema.Types.Mixed,
      default: { positive: 0, negative: 0, neutral: 0, unclear: 0 },
    },
    happinessIndex: { type: Number, default: null },
    tensionSignal: { type: Number, default: null },
    consistency: { type: Number, default: 0 },
    themes: {
      type: mongoose.Schema.Types.Mixed,
      default: { all: [], day: [], upset: [], exciting: [] },
    },
    formulaVersion: { type: String, default: "1.0" },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" } }
);

dailyMetricSchema.index({ userId: 1, localDate: 1 }, { unique: true });

export const DailyMetricModel =
  mongoose.models.DailyMetric || mongoose.model("DailyMetric", dailyMetricSchema);

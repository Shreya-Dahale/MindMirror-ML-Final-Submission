import mongoose from "mongoose";

// Personality & Behaviour Profile result. Only derived scores are stored - the raw free-text
// reflections are analysed and discarded, never saved.
const assessmentResultSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    assessmentVersion: { type: String, required: true },
    responses: { type: Map, of: Number, required: true },
    status: { type: String, enum: ["ok", "insufficient_data"], default: "ok" },
    scales: { type: [mongoose.Schema.Types.Mixed], default: [] },
    highlights: { type: [mongoose.Schema.Types.Mixed], default: [] },
    profile: { type: mongoose.Schema.Types.Mixed, default: null },
    textAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
    safety: { type: mongoose.Schema.Types.Mixed, default: {} },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

assessmentResultSchema.index({ userId: 1, completedAt: -1 });

export const AssessmentResultModel =
  mongoose.models.AssessmentResult || mongoose.model("AssessmentResult", assessmentResultSchema);

import mongoose from "mongoose";

const suggestionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    localDate: { type: String, required: true },
    ruleId: { type: String, required: true },
    message: { type: String, required: true },
    reason: { type: String, required: true },
    source: { type: String, default: "" },
    priority: { type: Number, default: 50 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

suggestionSchema.index({ userId: 1, localDate: -1 });

export const SuggestionModel =
  mongoose.models.Suggestion || mongoose.model("Suggestion", suggestionSchema);

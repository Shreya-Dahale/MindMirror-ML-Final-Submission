import mongoose from "mongoose";

const journalSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    // Non-unique: users can save multiple journals on the same localDate (Project Plan 5.4)
    localDate: { type: String, required: true },
    dayText: { type: String, default: "" },
    upsetText: { type: String, default: "" },
    excitingText: { type: String, default: "" },
    analysisStatus: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
    },
    analysisError: { type: String, default: null },
    crisisKeywordsDetected: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" } }
);

journalSchema.index({ userId: 1, localDate: -1, createdAt: -1 });

export const JournalModel =
  mongoose.models.Journal || mongoose.model("Journal", journalSchema);

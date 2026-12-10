// LEGACY: only used to purge old WHO-5 rows when a user deletes their account. No WHO-5 feature remains.
import mongoose from "mongoose";

const quizResultSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    answers: {
      type: [Number],
      required: true,
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length === 5 &&
          arr.every((v) => Number.isInteger(v) && v >= 0 && v <= 5),
        message: "WHO-5 requires 5 integer answers between 0 and 5.",
      },
    },
    rawScore: { type: Number, required: true, min: 0, max: 25 },
    percentageScore: { type: Number, required: true, min: 0, max: 100 },
    questionnaireVersion: { type: String, default: "WHO-5-2024" },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

quizResultSchema.index({ userId: 1, completedAt: -1 });

export const QuizResultModel =
  mongoose.models.QuizResult || mongoose.model("QuizResult", quizResultSchema);

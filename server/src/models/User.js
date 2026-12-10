import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    displayName: { type: String, default: "" },
    timezone: { type: String, default: "Asia/Kolkata" },
    isAdultConfirmed: { type: Boolean, default: false },
    analysisConsent: { type: Boolean, default: false },
    consentVersion: { type: String, default: "1.0" },
    consentAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" } }
);

export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);

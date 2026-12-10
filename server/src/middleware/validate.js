import { z } from "zod";

export const signupSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128, "Password is too long."),
  timezone: z.string().trim().min(1).max(80).optional(),
  isAdultConfirmed: z.boolean().optional().default(false),
  analysisConsent: z.boolean().optional().default(false),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  password: z.string().min(1, "Password is required.").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(200),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  token: z.string().trim().min(1, "Reset code is required."),
  newPassword: z.string().min(6, "New password must be at least 6 characters.").max(128),
});

export const userUpdateSchema = z.object({
  displayName: z.string().trim().max(120).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  isAdultConfirmed: z.boolean().optional(),
  analysisConsent: z.boolean().optional(),
  consentVersion: z.string().trim().max(32).optional(),
});

const ASSESSMENT_ITEM_ID = /^q(0[1-9]|[12][0-9]|30)$/;
const ASSESSMENT_TEXT_ID = /^d0[1-3]$/;

// Personality & Behaviour Profile submission: Likert 1-5 for q01..q30 (>= 24 answered),
// plus optional free-text reflections d01..d03.
export const assessmentSubmitSchema = z.object({
  responses: z
    .record(z.number().int().min(1).max(5))
    .refine((r) => Object.keys(r).every((k) => ASSESSMENT_ITEM_ID.test(k)), {
      message: "Unknown question id in responses.",
    })
    .refine((r) => Object.keys(r).length >= 24, {
      message: "Please answer at least 24 of the 30 questions.",
    }),
  descriptive: z
    .record(z.string().max(2000))
    .optional()
    .default({})
    .refine((r) => Object.keys(r).every((k) => ASSESSMENT_TEXT_ID.test(k)), {
      message: "Unknown reflection id.",
    }),
});

export const journalUpsertSchema = z
  .object({
    localDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "localDate must be YYYY-MM-DD")
      .optional(),
    dayText: z.string().max(10000).optional().default(""),
    upsetText: z.string().max(5000).optional().default(""),
    excitingText: z.string().max(5000).optional().default(""),
  })
  .refine(
    (data) =>
      data.dayText.trim().length > 0 ||
      data.upsetText.trim().length > 0 ||
      data.excitingText.trim().length > 0,
    { message: "Please write at least one response before saving your journal." }
  );

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: result.error.issues[0]?.message || "Validation failed",
        details: result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }
    req.validatedBody = result.data;
    return next();
  };
}

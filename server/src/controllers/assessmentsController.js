import { getAssessmentQuestionsFromML, scoreAssessmentWithML } from "../services/mlClient.js";

const QUESTIONS_TTL_MS = 60 * 60 * 1000;

function mlUnavailable(res) {
  return res.status(503).json({
    error:
      "The profile service is temporarily unavailable. Your answers are still on this page - please try again in a moment.",
  });
}

/**
 * Personality & Behaviour Profile.
 * The ML service owns the question bank and the scoring; this controller authenticates,
 * applies consent rules, stores only derived results, and returns them.
 */
export function createAssessmentsController({
  store,
  questionsFn = getAssessmentQuestionsFromML,
  scoreFn = scoreAssessmentWithML,
}) {
  let cache = { at: 0, data: null };

  return {
    async getQuestions(_req, res, next) {
      try {
        if (!cache.data || Date.now() - cache.at > QUESTIONS_TTL_MS) {
          try {
            cache = { at: Date.now(), data: await questionsFn() };
          } catch {
            if (!cache.data) return mlUnavailable(res);
          }
        }
        return res.json(cache.data);
      } catch (err) {
        return next(err);
      }
    },

    async submit(req, res, next) {
      try {
        const user = await store.findUserById(req.authUser.userId);
        if (!user) {
          return res.status(404).json({ error: "User not found." });
        }
        if (!user.isAdultConfirmed) {
          return res.status(403).json({
            error: "Please confirm you are 18+ in onboarding/settings before submitting.",
          });
        }

        const { responses, descriptive } = req.validatedBody;
        // Free text is only analysed when the user has consented to text analysis.
        const hasText = Object.values(descriptive).some((t) => String(t).trim().length > 0);
        const textSkipped = hasText && !user.analysisConsent;
        const textToSend = user.analysisConsent ? descriptive : {};

        let result;
        try {
          result = await scoreFn({ responses, descriptive: textToSend });
        } catch (err) {
          if (err?.response?.status === 422) {
            return res.status(400).json({ error: "Some answers were not valid. Please review and try again." });
          }
          return mlUnavailable(res);
        }

        const saved = await store.createAssessmentResult({
          userId: user._id,
          assessmentVersion: result.assessmentVersion,
          responses,
          status: result.status,
          scales: result.scales,
          highlights: result.highlights,
          profile: result.profile,
          textAnalysis: result.textAnalysis,
          safety: result.safety,
          metadata: result.metadata,
          completedAt: new Date().toISOString(),
        });

        return res.status(201).json({ assessment: saved, textSkipped });
      } catch (err) {
        return next(err);
      }
    },

    async list(req, res, next) {
      try {
        const results = await store.listAssessmentResults(req.authUser.userId);
        return res.json({ assessments: results });
      } catch (err) {
        return next(err);
      }
    },
  };
}

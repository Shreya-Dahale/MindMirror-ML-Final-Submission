import { scoreWho5, WHO5_ATTRIBUTION, WHO5_STATEMENTS, WHO5_OPTIONS } from "../services/scoring.js";

export function createQuizzesController({ store }) {
  return {
    async submitQuiz(req, res, next) {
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

        const { answers } = req.validatedBody;
        const scored = scoreWho5(answers);

        const saved = await store.createQuizResult({
          userId: user._id,
          answers,
          rawScore: scored.rawScore,
          percentageScore: scored.percentageScore,
          questionnaireVersion: scored.questionnaireVersion,
          completedAt: new Date().toISOString(),
        });

        return res.status(201).json({
          quizResult: saved,
          interpretation: scored,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listQuizzes(req, res, next) {
      try {
        const results = await store.listQuizResults(req.authUser.userId);
        return res.json({
          quizzes: results,
          questionnaire: {
            version: "WHO-5-2024",
            statements: WHO5_STATEMENTS,
            options: WHO5_OPTIONS,
            attribution: WHO5_ATTRIBUTION,
          },
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}

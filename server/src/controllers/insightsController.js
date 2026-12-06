import {
  addDaysIso,
  computeInsightsSummary,
  getTodayLocalDate,
} from "../services/indices.js";
import { CRISIS_SUPPORT_NOTICE, EXPERIMENTAL_NOTICE } from "../services/safety.js";
import { WHO5_ATTRIBUTION } from "../services/scoring.js";
import { evaluateSuggestions } from "../services/suggestions.js";

export function createInsightsController({ store }) {
  return {
    async getInsights(req, res, next) {
      try {
        const user = await store.findUserById(req.authUser.userId);
        if (!user) {
          return res.status(404).json({ error: "User not found." });
        }

        const today = getTodayLocalDate(user.timezone);
        const to =
          typeof req.query.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)
            ? req.query.to
            : today;
        const from =
          typeof req.query.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)
            ? req.query.from
            : addDaysIso(to, -29);

        const ruleFrom = from < addDaysIso(to, -13) ? from : addDaysIso(to, -13);

        const [allMetrics, recentJournals, quizzes] = await Promise.all([
          store.listDailyMetrics(user._id, { from: ruleFrom, to }),
          store.listJournals(user._id, { from: addDaysIso(to, -2), to }),
          store.listQuizResults(user._id),
        ]);

        const chartMetrics = allMetrics.filter(
          (m) => m.localDate >= from && m.localDate <= to
        );
        const summary = computeInsightsSummary(allMetrics, to);
        const recentCrisisDetected = recentJournals.some((j) => j.crisisKeywordsDetected);
        const suggestions = evaluateSuggestions({ summary, recentCrisisDetected });

        return res.json({
          from,
          to,
          dailyMetrics: chartMetrics,
          summary,
          suggestions,
          latestQuiz: quizzes[0] || null,
          notices: {
            experimental: EXPERIMENTAL_NOTICE,
            crisisSupport: CRISIS_SUPPORT_NOTICE,
            who5Attribution: WHO5_ATTRIBUTION,
          },
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}

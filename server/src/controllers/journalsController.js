import {
  addDaysIso,
  aggregateDailyFromAnalyses,
  computeInsightsSummary,
  getTodayLocalDate,
  recalculateDailyMetric,
} from "../services/indices.js";
import { analyzeJournalWithML } from "../services/mlClient.js";
import { checkCrisisLanguage, EXPERIMENTAL_NOTICE } from "../services/safety.js";
import { evaluateSuggestions } from "../services/suggestions.js";

export function createJournalsController({ store, analyzeFn = analyzeJournalWithML }) {
  async function getVerifiedConsentedUser(req, res) {
    const user = await store.findUserById(req.authUser.userId);
    if (!user || !user.isAdultConfirmed || !user.analysisConsent) {
      res.status(403).json({
        error: "18+ confirmation and analysis consent are required before journaling.",
        code: "CONSENT_REQUIRED",
      });
      return null;
    }
    return user;
  }

  async function refreshSuggestions(userId, referenceDate) {
    const from14 = addDaysIso(referenceDate, -13);
    const [metrics, recentJournals] = await Promise.all([
      store.listDailyMetrics(userId, { from: from14, to: referenceDate }),
      store.listJournals(userId, { from: addDaysIso(referenceDate, -2), to: referenceDate }),
    ]);
    const recentCrisisDetected = recentJournals.some((j) => j.crisisKeywordsDetected);
    const summary = computeInsightsSummary(metrics, referenceDate);
    const nextSuggestions = evaluateSuggestions({ summary, recentCrisisDetected });
    await store.replaceSuggestionsForDate(userId, referenceDate, nextSuggestions);
    return nextSuggestions;
  }

  async function runMlAndPersist(journal, user) {
    try {
      const ml = await analyzeFn({
        dayText: journal.dayText,
        upsetText: journal.upsetText,
        excitingText: journal.excitingText,
      });

      const analysis = await store.upsertAnalysis(journal._id, {
        userId: user._id,
        status: ml.status,
        sentenceResults: ml.sentenceResults || [],
        detectedEmotions: ml.detectedEmotions || [],
        emotionPercentages: ml.emotionPercentages || {},
        toneSplit: ml.toneSplit || { positive: 0, negative: 0, neutral: 0, unclear: 0 },
        happinessIndex: ml.happinessIndex ?? null,
        tensionSignal: ml.tensionSignal ?? null,
        themes: ml.themes || { all: [], day: [], upset: [], exciting: [] },
        safetyCheck: ml.safetyCheck || checkCrisisLanguage(journal),
        metadata: ml.metadata || {},
        modelVersion: ml.modelVersion || "unknown",
        modelType: ml.modelType || "transformer",
        analysedAt: new Date().toISOString(),
      });

      const updatedJournal = await store.updateJournal(journal._id, {
        analysisStatus: "completed",
        analysisError: null,
        crisisKeywordsDetected: Boolean(
          journal.crisisKeywordsDetected || ml.safetyCheck?.crisisKeywordsDetected
        ),
      });

      const dailyMetric = await recalculateDailyMetric(store, user._id, journal.localDate);
      await refreshSuggestions(user._id, journal.localDate);

      return { journal: updatedJournal, analysis, dailyMetric };
    } catch (err) {
      const updatedJournal = await store.updateJournal(journal._id, {
        analysisStatus: "failed",
        analysisError: err.message || "ML analysis service unavailable",
      });
      const dailyMetric = await recalculateDailyMetric(store, user._id, journal.localDate);
      await refreshSuggestions(user._id, journal.localDate);

      return { journal: updatedJournal, analysis: null, dailyMetric };
    }
  }

  return {
    async createJournal(req, res, next) {
      try {
        const user = await getVerifiedConsentedUser(req, res);
        if (!user) return;

        const { dayText, upsetText, excitingText, localDate } = req.validatedBody;
        const resolvedDate = localDate || getTodayLocalDate(user.timezone);

        const safetyCheck = checkCrisisLanguage({ dayText, upsetText, excitingText });

        const savedJournal = await store.createJournal({
          userId: user._id,
          localDate: resolvedDate,
          dayText,
          upsetText,
          excitingText,
          analysisStatus: "pending",
          crisisKeywordsDetected: safetyCheck.crisisKeywordsDetected,
        });

        const { journal, analysis, dailyMetric } = await runMlAndPersist(savedJournal, user);

        return res.status(201).json({
          journal,
          analysis,
          dailyMetric,
          safetyCheck,
          experimentalNotice: EXPERIMENTAL_NOTICE,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listJournals(req, res, next) {
      try {
        const userId = req.authUser.userId;
        const { date, from, to } = req.query;
        const journals = await store.listJournals(userId, { date, from, to });
        const analyses = await store.listAnalysesByJournalIds(journals.map((j) => j._id));
        const analysesMap = new Map(analyses.map((a) => [a.journalId, a]));

        const enriched = journals.map((j) => ({
          ...j,
          analysis: analysesMap.get(j._id) || null,
        }));

        const byDate = new Map();
        for (const j of journals) {
          if (!byDate.has(j.localDate)) byDate.set(j.localDate, []);
          byDate.get(j.localDate).push(j);
        }

        const dailySummaries = Array.from(byDate.entries()).map(([d, items]) => ({
          localDate: d,
          ...aggregateDailyFromAnalyses(items, analysesMap),
        }));

        return res.json({
          journals: enriched,
          dailySummaries,
          experimentalNotice: EXPERIMENTAL_NOTICE,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getJournalById(req, res, next) {
      try {
        const journal = await store.getJournalById(req.params.id);
        if (!journal || journal.userId !== req.authUser.userId) {
          return res.status(404).json({ error: "Journal not found" });
        }

        const analysis = await store.getAnalysisByJournalId(journal._id);
        return res.json({ journal, analysis, experimentalNotice: EXPERIMENTAL_NOTICE });
      } catch (err) {
        return next(err);
      }
    },

    async updateJournal(req, res, next) {
      try {
        const user = await getVerifiedConsentedUser(req, res);
        if (!user) return;

        const existing = await store.getJournalById(req.params.id);
        if (!existing || existing.userId !== user._id) {
          return res.status(404).json({ error: "Journal not found" });
        }

        const { dayText, upsetText, excitingText, localDate } = req.validatedBody;
        const targetDate = localDate || existing.localDate;
        const safetyCheck = checkCrisisLanguage({ dayText, upsetText, excitingText });

        const updated = await store.updateJournal(existing._id, {
          localDate: targetDate,
          dayText,
          upsetText,
          excitingText,
          analysisStatus: "pending",
          analysisError: null,
          crisisKeywordsDetected: safetyCheck.crisisKeywordsDetected,
        });

        if (existing.localDate !== targetDate) {
          await recalculateDailyMetric(store, user._id, existing.localDate);
        }

        const { journal, analysis, dailyMetric } = await runMlAndPersist(updated, user);

        return res.json({
          journal,
          analysis,
          dailyMetric,
          safetyCheck,
          experimentalNotice: EXPERIMENTAL_NOTICE,
        });
      } catch (err) {
        return next(err);
      }
    },

    async deleteJournal(req, res, next) {
      try {
        const userId = req.authUser.userId;
        const existing = await store.getJournalById(req.params.id);
        if (!existing || existing.userId !== userId) {
          return res.status(404).json({ error: "Journal not found" });
        }

        await store.deleteAnalysisByJournalId(existing._id);
        await store.deleteJournal(existing._id);
        const dailyMetric = await recalculateDailyMetric(store, userId, existing.localDate);
        await refreshSuggestions(userId, existing.localDate);

        return res.json({ deleted: true, localDate: existing.localDate, dailyMetric });
      } catch (err) {
        return next(err);
      }
    },

    async retryAnalysis(req, res, next) {
      try {
        const user = await getVerifiedConsentedUser(req, res);
        if (!user) return;

        const existing = await store.getJournalById(req.params.id);
        if (!existing || existing.userId !== user._id) {
          return res.status(404).json({ error: "Journal not found" });
        }

        const pending = await store.updateJournal(existing._id, {
          analysisStatus: "pending",
          analysisError: null,
        });

        const { journal, analysis, dailyMetric } = await runMlAndPersist(pending, user);
        return res.json({
          journal,
          analysis,
          dailyMetric,
          safetyCheck: checkCrisisLanguage(journal),
          experimentalNotice: EXPERIMENTAL_NOTICE,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}

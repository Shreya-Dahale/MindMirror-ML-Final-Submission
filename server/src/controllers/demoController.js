import { addDaysIso, getTodayLocalDate, recalculateDailyMetric } from "../services/indices.js";
import { analyzeJournalWithML } from "../services/mlClient.js";
import { checkCrisisLanguage } from "../services/safety.js";
import { scoreWho5 } from "../services/scoring.js";

function buildFictionalDemoEntries(today) {
  return [
    {
      offset: -12,
      dayText: "Attended morning lectures and took detailed notes in the library. Felt fairly focused.",
      upsetText: "Stayed up past midnight revising notes and struggled to sleep well.",
      excitingText: "Grabbed coffee with friends after class and laughed a lot.",
      fallback: { happiness: 61, tension: 24, pos: 58, neg: 22, neu: 20, unc: 0, themes: { all: ["studies", "sleep", "friends"], day: ["studies"], upset: ["sleep"], exciting: ["friends"] }, emotions: [{ label: "joy", percentage: 38, totalScore: 0.72, group: "positive" }, { label: "neutral", percentage: 20, totalScore: 0.38, group: "neutral" }, { label: "disappointment", percentage: 22, totalScore: 0.42, group: "negative" }, { label: "amusement", percentage: 20, totalScore: 0.38, group: "positive" }] },
    },
    {
      offset: -10,
      dayText: "Worked on the project presentation at my desk all morning. Tight deadline made me feel rushed.",
      upsetText: "Could not sleep early again because of late night screen time.",
      excitingText: "Went for an evening walk in the park under clear skies.",
      fallback: { happiness: 56, tension: 38, pos: 48, neg: 36, neu: 16, unc: 0, themes: { all: ["work", "sleep", "nature"], day: ["work"], upset: ["sleep"], exciting: ["nature"] }, emotions: [{ label: "nervousness", percentage: 36, totalScore: 0.65, group: "negative" }, { label: "relief", percentage: 28, totalScore: 0.51, group: "positive" }, { label: "optimism", percentage: 20, totalScore: 0.36, group: "positive" }, { label: "neutral", percentage: 16, totalScore: 0.29, group: "neutral" }] },
    },
    {
      offset: -8,
      dayText: "Had a long commute in heavy traffic and missed the morning standup.",
      upsetText: "Another restless night waking up tired before the alarm.",
      excitingText: "Cooked a comforting dinner and read a chapter of my novel.",
      fallback: { happiness: 47, tension: 52, pos: 38, neg: 44, neu: 18, unc: 0, themes: { all: ["travel", "work", "sleep", "hobbies"], day: ["travel", "work"], upset: ["sleep"], exciting: ["hobbies"] }, emotions: [{ label: "annoyance", percentage: 44, totalScore: 0.74, group: "negative" }, { label: "relief", percentage: 38, totalScore: 0.64, group: "positive" }, { label: "neutral", percentage: 18, totalScore: 0.3, group: "neutral" }] },
    },
    {
      offset: -4,
      dayText: "Met my team to review our prototype and everything ran smoothly.",
      upsetText: "",
      excitingText: "Watched the sunset from the terrace with my sister and felt deeply grateful.",
      fallback: { happiness: 81, tension: 12, pos: 74, neg: 12, neu: 14, unc: 0, themes: { all: ["work", "nature", "family"], day: ["work"], upset: [], exciting: ["nature", "family"] }, emotions: [{ label: "gratitude", percentage: 42, totalScore: 0.85, group: "positive" }, { label: "joy", percentage: 32, totalScore: 0.65, group: "positive" }, { label: "neutral", percentage: 14, totalScore: 0.28, group: "neutral" }, { label: "annoyance", percentage: 12, totalScore: 0.24, group: "negative" }] },
    },
    {
      offset: -2,
      dayText: "Today I woke up early in the morning to catch my train. The station was crowded, which made me slightly nervous.",
      upsetText: "Someone had sat in my reserved seat and argued rudely before moving.",
      excitingText: "When we reached the destination it was evening, and the orange sunset looked breathtaking. I felt relieved.",
      fallback: { happiness: 66, tension: 34, pos: 62, neg: 30, neu: 8, unc: 0, themes: { all: ["travel", "nature"], day: ["travel"], upset: ["travel"], exciting: ["nature"] }, emotions: [{ label: "admiration", percentage: 34, totalScore: 0.82, group: "positive" }, { label: "relief", percentage: 28, totalScore: 0.68, group: "positive" }, { label: "annoyance", percentage: 18, totalScore: 0.44, group: "negative" }, { label: "nervousness", percentage: 12, totalScore: 0.29, group: "negative" }, { label: "neutral", percentage: 8, totalScore: 0.19, group: "neutral" }] },
    },
    {
      offset: 0,
      dayText: "Finished my morning study routine and went for a quiet walk outside.",
      upsetText: "Felt a bit drained by afternoon emails.",
      excitingText: "Called my best friend and planned a weekend hike in nature.",
      fallback: { happiness: 70, tension: 19, pos: 64, neg: 24, neu: 12, unc: 0, themes: { all: ["studies", "health", "work", "friends", "nature"], day: ["studies", "health"], upset: ["work"], exciting: ["friends", "nature"] }, emotions: [{ label: "joy", percentage: 36, totalScore: 0.75, group: "positive" }, { label: "optimism", percentage: 28, totalScore: 0.58, group: "positive" }, { label: "disappointment", percentage: 24, totalScore: 0.5, group: "negative" }, { label: "neutral", percentage: 12, totalScore: 0.25, group: "neutral" }] },
    },
  ];
}

export function createDemoController({ store, analyzeFn = analyzeJournalWithML }) {
  return {
    async seedFictionalDemo(req, res, next) {
      try {
        const user = await store.findUserById(req.authUser.userId);
        if (!user) {
          return res.status(404).json({ error: "User not found." });
        }

        await store.updateUserById(user._id, {
          isAdultConfirmed: true,
          analysisConsent: true,
          consentAt: user.consentAt || new Date().toISOString(),
        });

        const existingJournals = await store.listJournals(user._id);
        if (existingJournals.length > 0) {
          return res.json({
            seeded: false,
            message: "Demo entries already exist for this account.",
            journalCount: existingJournals.length,
          });
        }

        const today = getTodayLocalDate(user.timezone);
        const entries = buildFictionalDemoEntries(today);
        const touchedDates = new Set();

        for (const item of entries) {
          const localDate = addDaysIso(today, item.offset);
          touchedDates.add(localDate);
          const safetyCheck = checkCrisisLanguage(item);

          const journal = await store.createJournal({
            userId: user._id,
            localDate,
            dayText: item.dayText,
            upsetText: item.upsetText,
            excitingText: item.excitingText,
            analysisStatus: "pending",
            crisisKeywordsDetected: safetyCheck.crisisKeywordsDetected,
          });

          try {
            const ml = await analyzeFn({
              dayText: item.dayText,
              upsetText: item.upsetText,
              excitingText: item.excitingText,
            });
            await store.upsertAnalysis(journal._id, {
              userId: user._id,
              status: ml.status,
              sentenceResults: ml.sentenceResults || [],
              detectedEmotions: ml.detectedEmotions || [],
              emotionPercentages: ml.emotionPercentages || {},
              toneSplit: ml.toneSplit,
              happinessIndex: ml.happinessIndex,
              tensionSignal: ml.tensionSignal,
              themes: ml.themes,
              safetyCheck: ml.safetyCheck || safetyCheck,
              metadata: ml.metadata || {},
              modelVersion: ml.modelVersion,
              modelType: ml.modelType,
            });
            await store.updateJournal(journal._id, { analysisStatus: "completed" });
          } catch {
            const fb = item.fallback;
            const emotionPercentages = {};
            for (const em of fb.emotions) emotionPercentages[em.label] = em.percentage;

            await store.upsertAnalysis(journal._id, {
              userId: user._id,
              status: "ok",
              sentenceResults: [],
              detectedEmotions: fb.emotions,
              emotionPercentages,
              toneSplit: { positive: fb.pos, negative: fb.neg, neutral: fb.neu, unclear: fb.unc },
              happinessIndex: fb.happiness,
              tensionSignal: fb.tension,
              themes: fb.themes,
              safetyCheck,
              metadata: { sampleSeededFallback: true },
              modelVersion: "sample-demo-fallback",
              modelType: "sample",
            });
            await store.updateJournal(journal._id, { analysisStatus: "completed" });
          }
        }

        for (const d of touchedDates) {
          await recalculateDailyMetric(store, user._id, d);
        }

        const quizAnswers = [3, 2, 3, 2, 3];
        const scored = scoreWho5(quizAnswers);
        await store.createQuizResult({
          userId: user._id,
          answers: quizAnswers,
          rawScore: scored.rawScore,
          percentageScore: scored.percentageScore,
          questionnaireVersion: scored.questionnaireVersion,
          completedAt: new Date(`${addDaysIso(today, -3)}T10:30:00Z`).toISOString(),
        });

        return res.status(201).json({
          seeded: true,
          message: "Loaded fictional sample history (never real private data).",
          journalCount: entries.length,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}

export const EMOTION_LABELS = [
  "admiration",
  "amusement",
  "anger",
  "annoyance",
  "approval",
  "caring",
  "confusion",
  "curiosity",
  "desire",
  "disappointment",
  "disapproval",
  "disgust",
  "embarrassment",
  "excitement",
  "fear",
  "gratitude",
  "grief",
  "joy",
  "love",
  "nervousness",
  "optimism",
  "pride",
  "realization",
  "relief",
  "remorse",
  "sadness",
  "surprise",
  "neutral",
];

function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getTodayLocalDate(timezone = "Asia/Kolkata") {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function aggregateDailyFromAnalyses(journals, analysesByJournalId) {
  const journalCount = journals.length;
  const completedAnalyses = journals
    .map((j) => analysesByJournalId.get(j._id))
    .filter(Boolean);

  // Happiness Index, emotionPercentages, and toneSplit average only across journals with status === 'ok'
  const okAnalyses = completedAnalyses.filter(
    (a) => a.status === "ok" && typeof a.happinessIndex === "number"
  );

  const emotionPercentages = {};
  for (const label of EMOTION_LABELS) {
    if (okAnalyses.length === 0) {
      emotionPercentages[label] = 0;
    } else {
      const sum = okAnalyses.reduce(
        (acc, a) => acc + Number(a.emotionPercentages?.[label] || 0),
        0
      );
      emotionPercentages[label] = round2(sum / okAnalyses.length);
    }
  }

  let toneSplit = { positive: 0, negative: 0, neutral: 0, unclear: 0 };
  if (okAnalyses.length > 0) {
    toneSplit = {
      positive: round2(
        okAnalyses.reduce((s, a) => s + Number(a.toneSplit?.positive || 0), 0) / okAnalyses.length
      ),
      negative: round2(
        okAnalyses.reduce((s, a) => s + Number(a.toneSplit?.negative || 0), 0) / okAnalyses.length
      ),
      neutral: round2(
        okAnalyses.reduce((s, a) => s + Number(a.toneSplit?.neutral || 0), 0) / okAnalyses.length
      ),
      unclear: round2(
        okAnalyses.reduce((s, a) => s + Number(a.toneSplit?.unclear || 0), 0) / okAnalyses.length
      ),
    };
  }

  const happinessIndex =
    okAnalyses.length > 0
      ? round2(
          okAnalyses.reduce((s, a) => s + Number(a.happinessIndex), 0) / okAnalyses.length
        )
      : null;

  // Tension signal uses dayText even if no emotion crossed cutoffs (as long as tensionSignal is a number)
  const tensionAnalyses = completedAnalyses.filter(
    (a) => typeof a.tensionSignal === "number"
  );
  const tensionSignal =
    tensionAnalyses.length > 0
      ? round2(
          tensionAnalyses.reduce((s, a) => s + Number(a.tensionSignal), 0) /
            tensionAnalyses.length
        )
      : null;

  // Each theme counts once per day regardless of how many journals mention it (Project Plan 4.3)
  const uniqueThemes = (key) => {
    const set = new Set();
    for (const a of completedAnalyses) {
      const arr = a.themes?.[key] || [];
      for (const item of arr) {
        set.add(item);
      }
    }
    const items = Array.from(set);
    if (items.length > 1 && items.includes("other")) {
      return items.filter((t) => t !== "other");
    }
    return items;
  };

  return {
    journalCount,
    validAnalysisCount: okAnalyses.length,
    emotionPercentages,
    toneSplit,
    happinessIndex,
    tensionSignal,
    themes: {
      all: uniqueThemes("all"),
      day: uniqueThemes("day"),
      upset: uniqueThemes("upset"),
      exciting: uniqueThemes("exciting"),
    },
    formulaVersion: "1.0",
  };
}

export async function computeConsistencyForDate(store, userId, referenceDate) {
  const fromDate = addDaysIso(referenceDate, -6);
  const metrics = await store.listDailyMetrics(userId, { from: fromDate, to: referenceDate });
  const activeDays = new Set(
    metrics.filter((m) => (m.journalCount || 0) > 0).map((m) => m.localDate)
  ).size;
  return round2((activeDays / 7) * 100);
}

export async function recalculateDailyMetric(store, userId, localDate) {
  const journals = await store.listJournals(userId, { date: localDate });
  if (journals.length === 0) {
    await store.deleteDailyMetric(userId, localDate);
    return null;
  }

  const analyses = await store.listAnalysesByJournalIds(journals.map((j) => j._id));
  const analysesMap = new Map(analyses.map((a) => [a.journalId, a]));

  const aggregated = aggregateDailyFromAnalyses(journals, analysesMap);
  const allMetricsBefore = await store.listDailyMetrics(userId, {
    from: addDaysIso(localDate, -6),
    to: localDate,
  });
  const activeDays = new Set(
    allMetricsBefore.filter((m) => (m.journalCount || 0) > 0).map((m) => m.localDate)
  );
  activeDays.add(localDate);
  const consistency = round2((activeDays.size / 7) * 100);

  return store.upsertDailyMetric(userId, localDate, {
    ...aggregated,
    consistency,
  });
}

export function computeInsightsSummary(dailyMetrics, referenceDate) {
  const window7From = addDaysIso(referenceDate, -6);
  const prev7From = addDaysIso(referenceDate, -13);
  const prev7To = addDaysIso(referenceDate, -7);
  const window14From = addDaysIso(referenceDate, -13);

  const current7 = dailyMetrics.filter(
    (m) => m.localDate >= window7From && m.localDate <= referenceDate
  );
  const previous7 = dailyMetrics.filter(
    (m) => m.localDate >= prev7From && m.localDate <= prev7To
  );
  const last14 = dailyMetrics.filter(
    (m) => m.localDate >= window14From && m.localDate <= referenceDate
  );

  const current7Happiness = current7.filter((m) => typeof m.happinessIndex === "number");
  const prev7Happiness = previous7.filter((m) => typeof m.happinessIndex === "number");

  const avg = (arr, key) =>
    arr.length > 0
      ? round2(arr.reduce((s, item) => s + Number(item[key]), 0) / arr.length)
      : null;

  const currentWeekHappiness = avg(current7Happiness, "happinessIndex");
  const previousWeekHappiness = avg(prev7Happiness, "happinessIndex");

  // Project Plan 4.4: show mood trend only with >= 3 journal days in each of the two weeks compared
  const trendEligible = current7Happiness.length >= 3 && prev7Happiness.length >= 3;
  const happinessDelta =
    trendEligible && currentWeekHappiness !== null && previousWeekHappiness !== null
      ? round2(currentWeekHappiness - previousWeekHappiness)
      : null;

  const tensionDays7 = current7.filter((m) => typeof m.tensionSignal === "number");
  const avgTension7 = avg(tensionDays7, "tensionSignal");
  const highTensionDays7 = tensionDays7.filter((m) => m.tensionSignal >= 60).length;

  const activeDays7 = new Set(
    current7.filter((m) => (m.journalCount || 0) > 0).map((m) => m.localDate)
  ).size;
  const consistency = round2((activeDays7 / 7) * 100);

  // Recurring themes: >= 3 days in 14 (Project Plan 4.4)
  const themeCountsAll = new Map();
  const themeCountsUpset = new Map();
  const themeCountsExciting = new Map();

  for (const m of last14) {
    for (const t of m.themes?.all || []) {
      if (t !== "other") themeCountsAll.set(t, (themeCountsAll.get(t) || 0) + 1);
    }
    for (const t of m.themes?.upset || []) {
      if (t !== "other") themeCountsUpset.set(t, (themeCountsUpset.get(t) || 0) + 1);
    }
    for (const t of m.themes?.exciting || []) {
      if (t !== "other") themeCountsExciting.set(t, (themeCountsExciting.get(t) || 0) + 1);
    }
  }

  const toRecurringList = (map, labelType) =>
    Array.from(map.entries())
      .filter(([, days]) => days >= 3)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([theme, dayCount]) => ({ theme, dayCount, type: labelType }));

  return {
    referenceDate,
    consistency,
    activeJournalDaysLast7: activeDays7,
    averageHappinessLast7: currentWeekHappiness,
    averageTensionLast7: avgTension7,
    highTensionDaysLast7: highTensionDays7,
    trend: {
      eligible: trendEligible,
      currentWeekDays: current7Happiness.length,
      previousWeekDays: prev7Happiness.length,
      currentWeekHappiness,
      previousWeekHappiness,
      delta: happinessDelta,
      noticeableChange: happinessDelta !== null && Math.abs(happinessDelta) >= 10,
      direction:
        happinessDelta === null
          ? null
          : happinessDelta >= 10
          ? "up"
          : happinessDelta <= -10
          ? "down"
          : "steady",
    },
    recurringThemes: {
      overall: toRecurringList(themeCountsAll, "overall"),
      possibleDifficultMomentThemes: toRecurringList(
        themeCountsUpset,
        "possible_difficult_moment_theme"
      ),
      positiveMomentThemes: toRecurringList(themeCountsExciting, "positive_moment_theme"),
    },
  };
}

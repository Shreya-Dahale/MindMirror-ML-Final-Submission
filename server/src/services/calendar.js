function toLocalDateFromIso(isoTimestamp, timezone = "Asia/Kolkata") {
  try {
    const dt = new Date(isoTimestamp);
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(dt);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return String(isoTimestamp).slice(0, 10);
  }
}

export async function getCalendarMonthData(store, userId, monthStr, timezone = "Asia/Kolkata") {
  const from = `${monthStr}-01`;
  const [y, m] = monthStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${monthStr}-${String(lastDay).padStart(2, "0")}`;

  const [journals, quizzes] = await Promise.all([
    store.listJournals(userId, { from, to }),
    store.listQuizResults(userId),
  ]);

  const daysMap = new Map();

  const ensureDay = (dateStr) => {
    if (!daysMap.has(dateStr)) {
      daysMap.set(dateStr, {
        date: dateStr,
        journalCount: 0,
        journals: [],
        quizCount: 0,
        quizzes: [],
      });
    }
    return daysMap.get(dateStr);
  };

  for (const j of journals) {
    const bucket = ensureDay(j.localDate);
    bucket.journalCount += 1;
    bucket.journals.push({
      _id: j._id,
      analysisStatus: j.analysisStatus,
      crisisKeywordsDetected: j.crisisKeywordsDetected,
      createdAt: j.createdAt,
    });
  }

  for (const q of quizzes) {
    const localDate = toLocalDateFromIso(q.completedAt, timezone);
    if (localDate >= from && localDate <= to) {
      const bucket = ensureDay(localDate);
      bucket.quizCount += 1;
      bucket.quizzes.push({
        _id: q._id,
        rawScore: q.rawScore,
        percentageScore: q.percentageScore,
        completedAt: q.completedAt,
      });
    }
  }

  const days = Array.from(daysMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  return {
    month: monthStr,
    from,
    to,
    days,
  };
}

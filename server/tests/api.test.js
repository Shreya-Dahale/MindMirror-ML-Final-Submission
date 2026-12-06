import request from "supertest";
import { createApp } from "../src/app.js";
import { createStore } from "../src/models/store.js";

function makeMockAnalysis({
  happinessIndex = 60,
  tensionSignal = 25,
  status = "ok",
  themes = { all: ["work"], day: ["work"], upset: [], exciting: [] },
  crisis = false,
  pos = 60,
  neg = 40,
} = {}) {
  return {
    modelVersion: "mock-v1",
    modelType: "transformer",
    status,
    sentenceResults: [],
    emotionPercentages: {
      joy: status === "ok" ? pos : 0,
      annoyance: status === "ok" ? neg : 0,
    },
    detectedEmotions:
      status === "ok"
        ? [
            { label: "joy", percentage: pos, totalScore: 0.8, group: "positive" },
            { label: "annoyance", percentage: neg, totalScore: 0.5, group: "negative" },
          ]
        : [],
    toneSplit:
      status === "ok"
        ? { positive: pos, negative: neg, neutral: 0, unclear: 0 }
        : { positive: 0, negative: 0, neutral: 0, unclear: 0 },
    happinessIndex: status === "ok" ? happinessIndex : null,
    tensionSignal,
    themes,
    safetyCheck: { crisisKeywordsDetected: crisis, notice: "Tele MANAS: 14416" },
    metadata: { sentenceCount: 1 },
  };
}

function setupTestServer({ analyzeFn } = {}) {
  const store = createStore({ useFileDb: true, memoryOnly: true });
  const { app } = createApp({ store, analyzeFn });
  return { app, store };
}

async function signupAndGetToken(app, { email, password = "password123", displayName = "Test User", isAdultConfirmed = true, analysisConsent = true }) {
  const res = await request(app)
    .post("/api/auth/signup")
    .send({ email, password, displayName, isAdultConfirmed, analysisConsent })
    .expect(201);
  expect(res.body.user.passwordHash).toBeUndefined();
  return res.body.token;
}

describe("MindMirror API (Self-Hosted JWT + bcryptjs)", () => {
  test("supports signup, login, wrong-password rejection, duplicate email, password reset, and rejects bad tokens", async () => {
    const { app } = setupTestServer();

    await request(app).get("/api/users/me").expect(401);
    await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer bad.jwt.token")
      .expect(401);

    const signup = await request(app)
      .post("/api/auth/signup")
      .send({
        displayName: "Divyanka",
        email: "divyanka@example.com",
        password: "secretPassword",
        isAdultConfirmed: true,
        analysisConsent: true,
      })
      .expect(201);

    expect(signup.body.token).toBeTruthy();
    expect(signup.body.user.passwordHash).toBeUndefined();

    // Duplicate email rejected
    await request(app)
      .post("/api/auth/signup")
      .send({
        displayName: "Divyanka",
        email: "divyanka@example.com",
        password: "secretPassword",
      })
      .expect(409);

    // Wrong password rejected
    await request(app)
      .post("/api/auth/login")
      .send({ email: "divyanka@example.com", password: "wrongPassword" })
      .expect(401);

    // Valid login succeeds
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "divyanka@example.com", password: "secretPassword" })
      .expect(200);
    expect(login.body.token).toBeTruthy();

    // Forgot & reset password flow
    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "divyanka@example.com" })
      .expect(200);
    expect(forgot.body.devResetToken).toBeTruthy();

    await request(app)
      .post("/api/auth/reset-password")
      .send({
        email: "divyanka@example.com",
        token: forgot.body.devResetToken,
        newPassword: "newSecretPassword",
      })
      .expect(200);

    await request(app)
      .post("/api/auth/login")
      .send({ email: "divyanka@example.com", password: "newSecretPassword" })
      .expect(200);
  });

  test("enforces 18+ and consent before creating journals, and isolates users", async () => {
    const { app } = setupTestServer({
      analyzeFn: async () => makeMockAnalysis({ happinessIndex: 66 }),
    });

    const tokenA = await signupAndGetToken(app, {
      email: "a@example.com",
      isAdultConfirmed: true,
      analysisConsent: false,
    });
    const tokenB = await signupAndGetToken(app, {
      email: "b@example.com",
      isAdultConfirmed: true,
      analysisConsent: true,
    });

    // Blocked without analysisConsent
    await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ dayText: "Today I took a train." })
      .expect(403);

    // Grant consent
    await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ analysisConsent: true })
      .expect(200);

    // Create journal as User A
    const created = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ localDate: "2026-12-01", dayText: "Today I took a train." })
      .expect(201);

    const journalId = created.body.journal._id;

    // User B cannot view, edit, or delete User A's journal
    await request(app)
      .get(`/api/journals/${journalId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(404);

    await request(app)
      .put(`/api/journals/${journalId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ dayText: "Tamper" })
      .expect(404);

    await request(app)
      .delete(`/api/journals/${journalId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(404);
  });

  test("scores WHO-5 quiz accurately and keeps it separate from mood tracking", async () => {
    const { app } = setupTestServer();
    const token = await signupAndGetToken(app, {
      email: "quiz@example.com",
      isAdultConfirmed: true,
      analysisConsent: false,
    });

    await request(app)
      .post("/api/quizzes")
      .set("Authorization", `Bearer ${token}`)
      .send({ answers: [3, 2, 3, 2] })
      .expect(400);

    const res = await request(app)
      .post("/api/quizzes")
      .set("Authorization", `Bearer ${token}`)
      .send({ answers: [3, 2, 3, 2, 3] })
      .expect(201);

    expect(res.body.quizResult.rawScore).toBe(13);
    expect(res.body.quizResult.percentageScore).toBe(52);
    expect(res.body.interpretation.belowCutoff).toBe(false);

    const low = await request(app)
      .post("/api/quizzes")
      .set("Authorization", `Bearer ${token}`)
      .send({ answers: [2, 2, 2, 2, 2] })
      .expect(201);

    expect(low.body.quizResult.rawScore).toBe(10);
    expect(low.body.quizResult.percentageScore).toBe(40);
    expect(low.body.interpretation.belowCutoff).toBe(true);
  });

  test("averages multiple journals per day, ignores no_clear_result, and recalculates on delete", async () => {
    let callCount = 0;
    const responses = [
      makeMockAnalysis({ happinessIndex: 55, themes: { all: ["work"], day: ["work"], upset: [], exciting: [] } }),
      makeMockAnalysis({ happinessIndex: 71, themes: { all: ["work", "friends"], day: ["work"], upset: [], exciting: ["friends"] } }),
      makeMockAnalysis({ status: "no_clear_result", happinessIndex: null, tensionSignal: 10 }),
    ];

    const { app } = setupTestServer({
      analyzeFn: async () => responses[callCount++],
    });

    const token = await signupAndGetToken(app, { email: "multi@example.com" });

    const j1 = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .send({ localDate: "2026-12-03", dayText: "Morning journal." })
      .expect(201);

    const j2 = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .send({ localDate: "2026-12-03", dayText: "Evening journal." })
      .expect(201);

    expect(j2.body.dailyMetric.journalCount).toBe(2);
    expect(j2.body.dailyMetric.happinessIndex).toBe(63);
    expect(j2.body.dailyMetric.themes.all).toEqual(["work", "friends"]);

    const j3 = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .send({ localDate: "2026-12-03", dayText: "Factual note." })
      .expect(201);

    expect(j3.body.dailyMetric.journalCount).toBe(3);
    expect(j3.body.dailyMetric.validAnalysisCount).toBe(2);
    expect(j3.body.dailyMetric.happinessIndex).toBe(63);

    const delRes = await request(app)
      .delete(`/api/journals/${j1.body.journal._id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(delRes.body.dailyMetric.journalCount).toBe(2);
    expect(delRes.body.dailyMetric.happinessIndex).toBe(71);
  });

  test("preserves journal on ML failure, allows retry, and detects crisis language", async () => {
    let shouldFail = true;
    const { app } = setupTestServer({
      analyzeFn: async () => {
        if (shouldFail) throw new Error("ML timeout");
        return makeMockAnalysis({ happinessIndex: 68, crisis: true });
      },
    });

    const token = await signupAndGetToken(app, { email: "crisis@example.com" });

    const saved = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .send({
        localDate: "2026-12-05",
        dayText: "I feel like I want to die today.",
      })
      .expect(201);

    expect(saved.body.journal.analysisStatus).toBe("failed");
    expect(saved.body.safetyCheck.crisisKeywordsDetected).toBe(true);

    const insights = await request(app)
      .get("/api/insights?from=2026-12-01&to=2026-12-05")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(insights.body.suggestions).toHaveLength(1);
    expect(insights.body.suggestions[0].ruleId).toBe("CRISIS_SUPPORT");

    shouldFail = false;
    const retried = await request(app)
      .post(`/api/journals/${saved.body.journal._id}/retry-analysis`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(retried.body.journal.analysisStatus).toBe("completed");
    expect(retried.body.analysis.happinessIndex).toBe(68);
  });

  test("deletes user account and invalidates existing JWT immediately", async () => {
    const { app } = setupTestServer({
      analyzeFn: async () => makeMockAnalysis({ happinessIndex: 70 }),
    });

    const token = await signupAndGetToken(app, { email: "del@example.com" });

    await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .send({ localDate: "2026-12-05", dayText: "Good day." })
      .expect(201);

    await request(app)
      .post("/api/quizzes")
      .set("Authorization", `Bearer ${token}`)
      .send({ answers: [4, 4, 4, 4, 4] })
      .expect(201);

    await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    // Existing JWT is now rejected with 401 because user record no longer exists
    await request(app)
      .get("/api/journals")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });
});

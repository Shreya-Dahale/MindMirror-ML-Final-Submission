import request from "supertest";
import { createApp } from "../src/app.js";
import { createStore } from "../src/models/store.js";

const QUESTIONS = {
  assessmentVersion: "test-v1",
  totalQuestions: 33,
  likertQuestions: Array.from({ length: 30 }, (_, i) => ({ id: `q${String(i + 1).padStart(2, "0")}`, text: `Q${i + 1}` })),
  descriptiveQuestions: [{ id: "d01", text: "d", placeholder: "", optional: true }],
  scale: [],
  scales: [],
  notice: "n",
};

function fakeScore({ responses, descriptive }) {
  return Promise.resolve({
    assessmentVersion: "test-v1",
    status: "ok",
    scales: [{ id: "openness", name: "Openness", group: "personality", score: 60, band: "moderate" }],
    highlights: [],
    profile: { id: "steady_planner", name: "Steady Planner", tagline: "t", summary: "s", strengths: [], watchouts: [], tips: [], confidence: "clear", probability: 0.7, alternatives: [], modelVersion: "m" },
    textAnalysis: Object.keys(descriptive).length ? { happinessIndex: 50, themes: ["x"] } : null,
    safety: { flagged: false, crisisKeywordsDetected: false, notice: "" },
    metadata: { likertAnswered: Object.keys(responses).length },
  });
}

function setup({ scoreFn = fakeScore, questionsFn = async () => QUESTIONS } = {}) {
  const store = createStore({ useFileDb: true, memoryOnly: true });
  const { app } = createApp({ store, assessmentQuestionsFn: questionsFn, assessmentScoreFn: scoreFn });
  return { app, store };
}

async function signup(app, { email, isAdultConfirmed = true, analysisConsent = true }) {
  const res = await request(app)
    .post("/api/auth/signup")
    .send({ email, password: "password123", displayName: "T", isAdultConfirmed, analysisConsent })
    .expect(201);
  return res.body.token;
}

const answers = (n = 30, v = 3) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${String(i + 1).padStart(2, "0")}`, v]));

describe("Personality & Behaviour Profile API", () => {
  test("requires auth", async () => {
    const { app } = setup();
    await request(app).get("/api/assessments/questions").expect(401);
    await request(app).post("/api/assessments").send({ responses: answers() }).expect(401);
    await request(app).get("/api/assessments").expect(401);
  });

  test("serves questions, scores, stores and lists results", async () => {
    const { app } = setup();
    const token = await signup(app, { email: "a@test.com" });
    const auth = { Authorization: `Bearer ${token}` };

    const q = await request(app).get("/api/assessments/questions").set(auth).expect(200);
    expect(q.body.likertQuestions).toHaveLength(30);

    const res = await request(app)
      .post("/api/assessments")
      .set(auth)
      .send({ responses: answers(), descriptive: { d01: "A hard week." } })
      .expect(201);
    expect(res.body.assessment.profile.name).toBe("Steady Planner");
    expect(res.body.assessment.textAnalysis.themes).toEqual(["x"]);
    expect(res.body.textSkipped).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain("A hard week."); // raw text is never stored/returned

    const list = await request(app).get("/api/assessments").set(auth).expect(200);
    expect(list.body.assessments).toHaveLength(1);
  });

  test("data isolation between users", async () => {
    const { app } = setup();
    const t1 = await signup(app, { email: "u1@test.com" });
    const t2 = await signup(app, { email: "u2@test.com" });
    await request(app).post("/api/assessments").set({ Authorization: `Bearer ${t1}` }).send({ responses: answers() }).expect(201);
    const other = await request(app).get("/api/assessments").set({ Authorization: `Bearer ${t2}` }).expect(200);
    expect(other.body.assessments).toHaveLength(0);
  });

  test("validation: range, unknown ids, too few answers, bad reflection ids", async () => {
    const { app } = setup();
    const auth = { Authorization: `Bearer ${await signup(app, { email: "v@test.com" })}` };
    const post = (body) => request(app).post("/api/assessments").set(auth).send(body);
    await post({ responses: { ...answers(), q01: 6 } }).expect(400);
    await post({ responses: { ...answers(), q01: 0 } }).expect(400);
    await post({ responses: { ...answers(), q31: 3 } }).expect(400);
    await post({ responses: answers(23) }).expect(400);
    await post({ responses: answers(), descriptive: { d09: "x" } }).expect(400);
    await post({ responses: answers(24) }).expect(201); // 24 of 30 is allowed
  });

  test("adult confirmation required; text skipped without analysis consent", async () => {
    const seen = [];
    const { app } = setup({ scoreFn: (p) => { seen.push(p); return fakeScore(p); } });
    const minor = await signup(app, { email: "m@test.com", isAdultConfirmed: false });
    await request(app).post("/api/assessments").set({ Authorization: `Bearer ${minor}` }).send({ responses: answers() }).expect(403);

    const noConsent = await signup(app, { email: "nc@test.com", analysisConsent: false });
    const res = await request(app)
      .post("/api/assessments")
      .set({ Authorization: `Bearer ${noConsent}` })
      .send({ responses: answers(), descriptive: { d01: "private" } })
      .expect(201);
    expect(res.body.textSkipped).toBe(true);
    expect(seen[0].descriptive).toEqual({}); // text never reached the ML service
  });

  test("ML outage returns 503 and nothing is saved", async () => {
    const { app, store } = setup({ scoreFn: async () => { throw new Error("down"); } });
    const token = await signup(app, { email: "d@test.com" });
    const auth = { Authorization: `Bearer ${token}` };
    await request(app).post("/api/assessments").set(auth).send({ responses: answers() }).expect(503);
    const me = await request(app).get("/api/users/me").set(auth);
    expect(await store.listAssessmentResults(me.body.user._id)).toHaveLength(0);
  });

  test("calendar and insights include assessments", async () => {
    const { app } = setup();
    const auth = { Authorization: `Bearer ${await signup(app, { email: "c@test.com" })}` };
    await request(app).post("/api/assessments").set(auth).send({ responses: answers() }).expect(201);

    const month = new Date().toISOString().slice(0, 7);
    const cal = await request(app).get(`/api/calendar?month=${month}`).set(auth).expect(200);
    const days = cal.body.days;
    expect(days.reduce((n, d) => n + d.assessmentCount, 0)).toBe(1);
    expect(days.find((d) => d.assessmentCount).assessments[0].profileName).toBe("Steady Planner");

    const ins = await request(app).get("/api/insights").set(auth).expect(200);
    expect(ins.body.latestAssessment.profile.id).toBe("steady_planner");
  });

  test("the old WHO-5 quiz API no longer exists", async () => {
    const { app } = setup();
    const auth = { Authorization: `Bearer ${await signup(app, { email: "w@test.com" })}` };
    await request(app).get("/api/quizzes").set(auth).expect(404);
    await request(app).post("/api/quizzes").set(auth).send({ answers: [3, 3, 3, 3, 3] }).expect(404);
  });
});

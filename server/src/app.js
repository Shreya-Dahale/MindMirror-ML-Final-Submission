import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { getEnv } from "./config/env.js";
import { createStore } from "./models/store.js";
import { createAuthMiddleware } from "./middleware/auth.js";
import {
  forgotPasswordSchema,
  journalUpsertSchema,
  assessmentSubmitSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  userUpdateSchema,
  validateBody,
} from "./middleware/validate.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";
import { createAuthController } from "./controllers/authController.js";
import { createUsersController } from "./controllers/usersController.js";
import { createAssessmentsController } from "./controllers/assessmentsController.js";
import { createJournalsController } from "./controllers/journalsController.js";
import { createInsightsController } from "./controllers/insightsController.js";
import { createCalendarController } from "./controllers/calendarController.js";
import { createDemoController } from "./controllers/demoController.js";
import { analyzeJournalWithML, checkMlHealth } from "./services/mlClient.js";

export function createApp({
  store,
  analyzeFn = analyzeJournalWithML,
  assessmentQuestionsFn,
  assessmentScoreFn,
} = {}) {
  const env = getEnv();
  const activeStore = store || createStore();

  const app = express();
  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "256kb" }));

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use("/api", limiter);

  const requireAuth = createAuthMiddleware({ store: activeStore });
  const authCtrl = createAuthController({ store: activeStore });
  const usersCtrl = createUsersController({ store: activeStore });
  const assessmentsCtrl = createAssessmentsController({
    store: activeStore,
    ...(assessmentQuestionsFn ? { questionsFn: assessmentQuestionsFn } : {}),
    ...(assessmentScoreFn ? { scoreFn: assessmentScoreFn } : {}),
  });
  const journalsCtrl = createJournalsController({ store: activeStore, analyzeFn });
  const insightsCtrl = createInsightsController({ store: activeStore });
  const calendarCtrl = createCalendarController({ store: activeStore });
  const demoCtrl = createDemoController({ store: activeStore, analyzeFn });

  // Public health endpoint
  app.get("/api/health", async (_req, res) => {
    const mlHealth = await checkMlHealth();
    res.json({
      status: "ok",
      service: "mindmirror-api",
      authMode: "self-hosted-jwt-bcrypt",
      storageMode: activeStore.mode,
      mlService: mlHealth,
    });
  });

  // Self-Hosted JWT + bcryptjs Auth Routes
  app.post("/api/auth/signup", validateBody(signupSchema), authCtrl.signup);
  app.post("/api/auth/login", validateBody(loginSchema), authCtrl.login);
  app.post("/api/auth/forgot-password", validateBody(forgotPasswordSchema), authCtrl.forgotPassword);
  app.post("/api/auth/reset-password", validateBody(resetPasswordSchema), authCtrl.resetPassword);
  if (env.enableDemoSeed) {
    app.post("/api/auth/demo-login", authCtrl.demoLogin);
  }

  // Users & Consent (Project Plan 6.2)
  app.get("/api/users/me", requireAuth, usersCtrl.getMe);
  app.patch("/api/users/me", requireAuth, validateBody(userUpdateSchema), usersCtrl.updateMe);
  app.delete("/api/users/me", requireAuth, usersCtrl.deleteMe);

  // Personality & Behaviour Profile (psychometric assessment)
  app.get("/api/assessments/questions", requireAuth, assessmentsCtrl.getQuestions);
  app.post("/api/assessments", requireAuth, validateBody(assessmentSubmitSchema), assessmentsCtrl.submit);
  app.get("/api/assessments", requireAuth, assessmentsCtrl.list);

  // Guided Journals (Project Plan 2.1 & 6.2)
  app.post("/api/journals", requireAuth, validateBody(journalUpsertSchema), journalsCtrl.createJournal);
  app.get("/api/journals", requireAuth, journalsCtrl.listJournals);
  app.get("/api/journals/:id", requireAuth, journalsCtrl.getJournalById);
  app.put("/api/journals/:id", requireAuth, validateBody(journalUpsertSchema), journalsCtrl.updateJournal);
  app.delete("/api/journals/:id", requireAuth, journalsCtrl.deleteJournal);
  app.post("/api/journals/:id/retry-analysis", requireAuth, journalsCtrl.retryAnalysis);

  // Insights & Calendar (Project Plan 4, 6.2)
  app.get("/api/insights", requireAuth, insightsCtrl.getInsights);
  app.get("/api/calendar", requireAuth, calendarCtrl.getCalendar);

  if (env.enableDemoSeed) {
    app.post("/api/demo/seed", requireAuth, demoCtrl.seedFictionalDemo);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, store: activeStore };
}

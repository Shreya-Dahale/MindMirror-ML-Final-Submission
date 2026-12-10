import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getEnv } from "../config/env.js";
import { AnalysisModel } from "./Analysis.js";
import { AssessmentResultModel } from "./AssessmentResult.js";
import { DailyMetricModel } from "./DailyMetric.js";
import { JournalModel } from "./Journal.js";
import { QuizResultModel } from "./QuizResult.js";
import { SuggestionModel } from "./Suggestion.js";
import { UserModel } from "./User.js";

function toPlain(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  if (obj._id !== undefined && obj._id !== null) {
    obj._id = String(obj._id);
  }
  return obj;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, resetTokenHash, resetTokenExpiresAt, ...safe } = user;
  return safe;
}

const EMPTY_DB = () => ({
  users: [],
  assessmentResults: [],
  journals: [],
  analyses: [],
  dailyMetrics: [],
  suggestions: [],
});

class DevFileDatabase {
  constructor(filePath = null, memoryOnly = false) {
    this.filePath = filePath;
    this.memoryOnly = memoryOnly;
    this.data = EMPTY_DB();
    if (!memoryOnly && filePath && fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        this.data = { ...EMPTY_DB(), ...parsed };
      } catch {
        this.data = EMPTY_DB();
      }
    }
  }

  save() {
    if (this.memoryOnly || !this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), "utf-8");
  }

  reset() {
    this.data = EMPTY_DB();
    this.save();
  }
}

function createId() {
  return crypto.randomBytes(12).toString("hex");
}

function clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function createStore({ useFileDb, dbPath, memoryOnly = false } = {}) {
  const env = getEnv();
  const isDevDb = useFileDb !== undefined ? useFileDb : env.devFileDb;
  const devDb = isDevDb ? new DevFileDatabase(dbPath || env.devDbPath, memoryOnly) : null;

  if (!isDevDb) {
    return {
      mode: "mongodb",
      async reset() {},
      async findUserByEmail(email) {
        return toPlain(await UserModel.findOne({ email: normalizeEmail(email) }));
      },
      async findUserById(userId) {
        try {
          return toPlain(await UserModel.findById(userId));
        } catch {
          return null;
        }
      },
      async createUser(fields) {
        const created = await UserModel.create({
          ...fields,
          email: normalizeEmail(fields.email),
        });
        return toPlain(created);
      },
      async updateUserById(userId, fields) {
        const updated = await UserModel.findByIdAndUpdate(
          userId,
          { $set: fields },
          { new: true }
        );
        return toPlain(updated);
      },
      async deleteAllUserData(userId) {
        await Promise.all([
          JournalModel.deleteMany({ userId }),
          AnalysisModel.deleteMany({ userId }),
          DailyMetricModel.deleteMany({ userId }),
          // legacy: purge any WHO-5 rows left over from earlier versions (privacy on account deletion)
          QuizResultModel.deleteMany({ userId }),
          AssessmentResultModel.deleteMany({ userId }),
          SuggestionModel.deleteMany({ userId }),
          UserModel.findByIdAndDelete(userId),
        ]);
      },
      async createAssessmentResult(doc) {
        return toPlain(await AssessmentResultModel.create(doc));
      },
      async listAssessmentResults(userId) {
        const rows = await AssessmentResultModel.find({ userId }).sort({ completedAt: -1 });
        return rows.map(toPlain);
      },
      async createJournal(doc) {
        return toPlain(await JournalModel.create(doc));
      },
      async getJournalById(id) {
        try {
          return toPlain(await JournalModel.findById(id));
        } catch {
          return null;
        }
      },
      async listJournals(userId, { date, from, to } = {}) {
        const query = { userId };
        if (date) {
          query.localDate = date;
        } else if (from || to) {
          query.localDate = {};
          if (from) query.localDate.$gte = from;
          if (to) query.localDate.$lte = to;
        }
        const rows = await JournalModel.find(query).sort({ localDate: -1, createdAt: -1 });
        return rows.map(toPlain);
      },
      async updateJournal(id, fields) {
        const updated = await JournalModel.findByIdAndUpdate(id, { $set: fields }, { new: true });
        return toPlain(updated);
      },
      async deleteJournal(id) {
        await JournalModel.findByIdAndDelete(id);
      },
      async upsertAnalysis(journalId, doc) {
        const updated = await AnalysisModel.findOneAndUpdate(
          { journalId },
          { $set: { ...doc, journalId } },
          { new: true, upsert: true }
        );
        return toPlain(updated);
      },
      async getAnalysisByJournalId(journalId) {
        return toPlain(await AnalysisModel.findOne({ journalId }));
      },
      async listAnalysesByJournalIds(journalIds) {
        if (!journalIds.length) return [];
        const rows = await AnalysisModel.find({ journalId: { $in: journalIds } });
        return rows.map(toPlain);
      },
      async deleteAnalysisByJournalId(journalId) {
        await AnalysisModel.deleteOne({ journalId });
      },
      async upsertDailyMetric(userId, localDate, doc) {
        const updated = await DailyMetricModel.findOneAndUpdate(
          { userId, localDate },
          { $set: { ...doc, userId, localDate } },
          { new: true, upsert: true }
        );
        return toPlain(updated);
      },
      async deleteDailyMetric(userId, localDate) {
        await DailyMetricModel.deleteOne({ userId, localDate });
      },
      async listDailyMetrics(userId, { from, to } = {}) {
        const query = { userId };
        if (from || to) {
          query.localDate = {};
          if (from) query.localDate.$gte = from;
          if (to) query.localDate.$lte = to;
        }
        const rows = await DailyMetricModel.find(query).sort({ localDate: 1 });
        return rows.map(toPlain);
      },
      async replaceSuggestionsForDate(userId, localDate, items) {
        await SuggestionModel.deleteMany({ userId, localDate });
        if (!items.length) return [];
        const docs = await SuggestionModel.insertMany(
          items.map((item) => ({ ...item, userId, localDate }))
        );
        return docs.map(toPlain);
      },
      async listSuggestions(userId) {
        const rows = await SuggestionModel.find({ userId }).sort({ localDate: -1, priority: 1 });
        return rows.map(toPlain);
      },
    };
  }

  // Dev File / In-Memory Store
  return {
    mode: memoryOnly ? "memory" : "dev-file",
    async reset() {
      devDb.reset();
    },
    async findUserByEmail(email) {
      const norm = normalizeEmail(email);
      const found = devDb.data.users.find((u) => normalizeEmail(u.email) === norm);
      return found ? clone(found) : null;
    },
    async findUserById(userId) {
      const found = devDb.data.users.find((u) => u._id === userId);
      return found ? clone(found) : null;
    },
    async createUser(fields) {
      const now = new Date().toISOString();
      const user = {
        _id: createId(),
        email: normalizeEmail(fields.email),
        passwordHash: fields.passwordHash,
        displayName: fields.displayName || "",
        timezone: fields.timezone || "Asia/Kolkata",
        isAdultConfirmed: Boolean(fields.isAdultConfirmed),
        analysisConsent: Boolean(fields.analysisConsent),
        consentVersion: fields.consentVersion || "1.0",
        consentAt: fields.consentAt || null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        createdAt: now,
        updatedAt: now,
      };
      devDb.data.users.push(user);
      devDb.save();
      return clone(user);
    },
    async updateUserById(userId, fields) {
      const idx = devDb.data.users.findIndex((u) => u._id === userId);
      if (idx < 0) return null;
      devDb.data.users[idx] = {
        ...devDb.data.users[idx],
        ...fields,
        updatedAt: new Date().toISOString(),
      };
      devDb.save();
      return clone(devDb.data.users[idx]);
    },
    async deleteAllUserData(userId) {
      devDb.data.journals = devDb.data.journals.filter((j) => j.userId !== userId);
      devDb.data.analyses = devDb.data.analyses.filter((a) => a.userId !== userId);
      devDb.data.dailyMetrics = devDb.data.dailyMetrics.filter((d) => d.userId !== userId);
      // legacy: purge any WHO-5 rows left in an older dev database file
      if (Array.isArray(devDb.data.quizResults)) {
        devDb.data.quizResults = devDb.data.quizResults.filter((q) => q.userId !== userId);
      }
      devDb.data.assessmentResults = (devDb.data.assessmentResults || []).filter((a) => a.userId !== userId);
      devDb.data.suggestions = devDb.data.suggestions.filter((s) => s.userId !== userId);
      devDb.data.users = devDb.data.users.filter((u) => u._id !== userId);
      devDb.save();
    },
    async createAssessmentResult(doc) {
      const item = {
        _id: createId(),
        completedAt: new Date().toISOString(),
        ...doc,
      };
      if (!devDb.data.assessmentResults) devDb.data.assessmentResults = [];
      devDb.data.assessmentResults.push(item);
      devDb.save();
      return clone(item);
    },
    async listAssessmentResults(userId) {
      return clone(
        (devDb.data.assessmentResults || [])
          .filter((a) => a.userId === userId)
          .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)))
      );
    },
    async createJournal(doc) {
      const now = new Date().toISOString();
      const item = {
        _id: createId(),
        dayText: "",
        upsetText: "",
        excitingText: "",
        analysisStatus: "pending",
        analysisError: null,
        crisisKeywordsDetected: false,
        ...doc,
        createdAt: doc.createdAt || now,
        updatedAt: doc.updatedAt || now,
      };
      devDb.data.journals.push(item);
      devDb.save();
      return clone(item);
    },
    async getJournalById(id) {
      const found = devDb.data.journals.find((j) => j._id === id);
      return found ? clone(found) : null;
    },
    async listJournals(userId, { date, from, to } = {}) {
      const items = devDb.data.journals.filter((j) => {
        if (j.userId !== userId) return false;
        if (date && j.localDate !== date) return false;
        if (from && j.localDate < from) return false;
        if (to && j.localDate > to) return false;
        return true;
      });
      items.sort((a, b) => {
        const d = String(b.localDate).localeCompare(String(a.localDate));
        if (d !== 0) return d;
        return String(b.createdAt).localeCompare(String(a.createdAt));
      });
      return clone(items);
    },
    async updateJournal(id, fields) {
      const idx = devDb.data.journals.findIndex((j) => j._id === id);
      if (idx < 0) return null;
      devDb.data.journals[idx] = {
        ...devDb.data.journals[idx],
        ...fields,
        updatedAt: new Date().toISOString(),
      };
      devDb.save();
      return clone(devDb.data.journals[idx]);
    },
    async deleteJournal(id) {
      devDb.data.journals = devDb.data.journals.filter((j) => j._id !== id);
      devDb.save();
    },
    async upsertAnalysis(journalId, doc) {
      const idx = devDb.data.analyses.findIndex((a) => a.journalId === journalId);
      const item = {
        _id: idx >= 0 ? devDb.data.analyses[idx]._id : createId(),
        analysedAt: new Date().toISOString(),
        ...doc,
        journalId,
      };
      if (idx >= 0) {
        devDb.data.analyses[idx] = item;
      } else {
        devDb.data.analyses.push(item);
      }
      devDb.save();
      return clone(item);
    },
    async getAnalysisByJournalId(journalId) {
      const found = devDb.data.analyses.find((a) => a.journalId === journalId);
      return found ? clone(found) : null;
    },
    async listAnalysesByJournalIds(journalIds) {
      const set = new Set(journalIds);
      return clone(devDb.data.analyses.filter((a) => set.has(a.journalId)));
    },
    async deleteAnalysisByJournalId(journalId) {
      devDb.data.analyses = devDb.data.analyses.filter((a) => a.journalId !== journalId);
      devDb.save();
    },
    async upsertDailyMetric(userId, localDate, doc) {
      const now = new Date().toISOString();
      const idx = devDb.data.dailyMetrics.findIndex(
        (d) => d.userId === userId && d.localDate === localDate
      );
      if (idx >= 0) {
        devDb.data.dailyMetrics[idx] = {
          ...devDb.data.dailyMetrics[idx],
          ...doc,
          userId,
          localDate,
          updatedAt: now,
        };
        devDb.save();
        return clone(devDb.data.dailyMetrics[idx]);
      }
      const item = {
        _id: createId(),
        ...doc,
        userId,
        localDate,
        createdAt: now,
        updatedAt: now,
      };
      devDb.data.dailyMetrics.push(item);
      devDb.save();
      return clone(item);
    },
    async deleteDailyMetric(userId, localDate) {
      devDb.data.dailyMetrics = devDb.data.dailyMetrics.filter(
        (d) => !(d.userId === userId && d.localDate === localDate)
      );
      devDb.save();
    },
    async listDailyMetrics(userId, { from, to } = {}) {
      const items = devDb.data.dailyMetrics.filter((d) => {
        if (d.userId !== userId) return false;
        if (from && d.localDate < from) return false;
        if (to && d.localDate > to) return false;
        return true;
      });
      items.sort((a, b) => String(a.localDate).localeCompare(String(b.localDate)));
      return clone(items);
    },
    async replaceSuggestionsForDate(userId, localDate, items) {
      devDb.data.suggestions = devDb.data.suggestions.filter(
        (s) => !(s.userId === userId && s.localDate === localDate)
      );
      const now = new Date().toISOString();
      const inserted = items.map((item) => ({
        _id: createId(),
        createdAt: now,
        ...item,
        userId,
        localDate,
      }));
      devDb.data.suggestions.push(...inserted);
      devDb.save();
      return clone(inserted);
    },
    async listSuggestions(userId) {
      return clone(
        devDb.data.suggestions
          .filter((s) => s.userId === userId)
          .sort((a, b) => {
            const d = String(b.localDate).localeCompare(String(a.localDate));
            if (d !== 0) return d;
            return (a.priority ?? 50) - (b.priority ?? 50);
          })
      );
    },
  };
}

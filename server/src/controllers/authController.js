import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getEnv } from "../config/env.js";
import { signAuthToken } from "../middleware/auth.js";
import { sanitizeUser } from "../models/store.js";

const BCRYPT_ROUNDS = 10;

export function createAuthController({ store }) {
  return {
    async signup(req, res, next) {
      try {
        const { displayName, email, password, timezone, isAdultConfirmed, analysisConsent } =
          req.validatedBody;
        const normalizedEmail = email.trim().toLowerCase();

        const existing = await store.findUserByEmail(normalizedEmail);
        if (existing) {
          return res.status(409).json({ error: "An account with this email already exists." });
        }

        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const consented = Boolean(isAdultConfirmed && analysisConsent);

        const user = await store.createUser({
          email: normalizedEmail,
          passwordHash,
          displayName: displayName.trim(),
          timezone: timezone || "Asia/Kolkata",
          isAdultConfirmed: Boolean(isAdultConfirmed),
          analysisConsent: Boolean(analysisConsent),
          consentVersion: "1.0",
          consentAt: consented ? new Date().toISOString() : null,
        });

        const token = signAuthToken(user);
        return res.status(201).json({
          token,
          user: sanitizeUser(user),
        });
      } catch (err) {
        return next(err);
      }
    },

    async login(req, res, next) {
      try {
        const { email, password } = req.validatedBody;
        const normalizedEmail = email.trim().toLowerCase();
        const user = await store.findUserByEmail(normalizedEmail);

        if (!user) {
          return res.status(401).json({ error: "Invalid email or password." });
        }

        const matches = await bcrypt.compare(password, user.passwordHash);
        if (!matches) {
          return res.status(401).json({ error: "Invalid email or password." });
        }

        const token = signAuthToken(user);
        return res.json({
          token,
          user: sanitizeUser(user),
        });
      } catch (err) {
        return next(err);
      }
    },

    async demoLogin(_req, res, next) {
      try {
        const demoEmail = "demo@mindmirror.local";
        let user = await store.findUserByEmail(demoEmail);
        if (!user) {
          const passwordHash = await bcrypt.hash(
            crypto.randomBytes(16).toString("hex"),
            BCRYPT_ROUNDS
          );
          user = await store.createUser({
            email: demoEmail,
            passwordHash,
            displayName: "MindMirror Demo User",
            timezone: "Asia/Kolkata",
            isAdultConfirmed: false,
            analysisConsent: false,
            consentVersion: "1.0",
            consentAt: null,
          });
        }
        const token = signAuthToken(user);
        return res.json({
          token,
          user: sanitizeUser(user),
        });
      } catch (err) {
        return next(err);
      }
    },

    async forgotPassword(req, res, next) {
      try {
        const { email } = req.validatedBody;
        const normalizedEmail = email.trim().toLowerCase();
        const user = await store.findUserByEmail(normalizedEmail);

        if (!user) {
          return res.json({
            message: "If an account exists for that email, a reset code has been generated.",
          });
        }

        const rawCode = String(crypto.randomInt(100000, 999999));
        const resetTokenHash = crypto.createHash("sha256").update(rawCode).digest("hex");
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

        await store.updateUserById(user._id, {
          resetTokenHash,
          resetTokenExpiresAt: expiresAt,
        });

        const env = getEnv();
        return res.json({
          message: "If an account exists for that email, a reset code has been generated.",
          // Exposed only in non-production when no external SMTP mailer is configured
          ...(env.isProd ? {} : { devResetToken: rawCode }),
        });
      } catch (err) {
        return next(err);
      }
    },

    async resetPassword(req, res, next) {
      try {
        const { email, token, newPassword } = req.validatedBody;
        const normalizedEmail = email.trim().toLowerCase();
        const user = await store.findUserByEmail(normalizedEmail);

        if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
          return res.status(400).json({ error: "Invalid or expired reset code." });
        }

        if (new Date(user.resetTokenExpiresAt).getTime() < Date.now()) {
          return res.status(400).json({ error: "Reset code has expired. Please request a new one." });
        }

        const incomingHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
        if (incomingHash !== user.resetTokenHash) {
          return res.status(400).json({ error: "Invalid reset code." });
        }

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await store.updateUserById(user._id, {
          passwordHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        });

        return res.json({ message: "Password updated. You can now sign in." });
      } catch (err) {
        return next(err);
      }
    },
  };
}

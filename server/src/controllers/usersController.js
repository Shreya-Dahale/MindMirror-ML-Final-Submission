import { sanitizeUser } from "../models/store.js";

export function createUsersController({ store }) {
  return {
    async getMe(req, res, next) {
      try {
        const user = await store.findUserById(req.authUser.userId);
        if (!user) {
          return res.status(404).json({ error: "User not found." });
        }
        return res.json({ user: sanitizeUser(user) });
      } catch (err) {
        return next(err);
      }
    },

    async updateMe(req, res, next) {
      try {
        const existing = await store.findUserById(req.authUser.userId);
        if (!existing) {
          return res.status(404).json({ error: "User not found." });
        }

        const body = req.validatedBody;
        const nextAdult =
          body.isAdultConfirmed !== undefined
            ? body.isAdultConfirmed
            : existing.isAdultConfirmed;
        const nextConsent =
          body.analysisConsent !== undefined
            ? body.analysisConsent
            : existing.analysisConsent;

        const updates = {
          ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
          ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
          isAdultConfirmed: nextAdult,
          analysisConsent: nextConsent,
          consentVersion: body.consentVersion || existing.consentVersion || "1.0",
          consentAt:
            nextAdult && nextConsent
              ? existing.consentAt || new Date().toISOString()
              : null,
        };

        const user = await store.updateUserById(existing._id, updates);
        return res.json({ user: sanitizeUser(user) });
      } catch (err) {
        return next(err);
      }
    },

    async deleteMe(req, res, next) {
      try {
        await store.deleteAllUserData(req.authUser.userId);
        return res.json({ deleted: true });
      } catch (err) {
        return next(err);
      }
    },
  };
}

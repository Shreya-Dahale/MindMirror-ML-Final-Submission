import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";

export function signAuthToken(user) {
  const env = getEnv();
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function createAuthMiddleware({ store }) {
  return async function requireAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization || "";
      if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing or malformed Authorization Bearer token." });
      }
      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({ error: "Empty Bearer token." });
      }

      const env = getEnv();
      const decoded = jwt.verify(token, env.jwtSecret);
      const userId = decoded?.sub;
      if (!userId) {
        return res.status(401).json({ error: "Invalid authentication token." });
      }

      const user = await store.findUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Account not found or has been deleted." });
      }

      req.authUser = {
        userId: user._id,
        email: user.email,
        displayName: user.displayName || "",
      };
      return next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired authentication token." });
    }
  };
}

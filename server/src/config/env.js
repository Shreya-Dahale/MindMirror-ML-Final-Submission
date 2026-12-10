import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const isProd = nodeEnv === "production";
  const jwtSecret =
    process.env.JWT_SECRET || (isProd ? "" : "mindmirror-dev-fallback-secret-change-me");

  if (isProd && !jwtSecret) {
    throw new Error("JWT_SECRET must be set in production.");
  }

  return {
    port: Number(process.env.PORT || 5000),
    nodeEnv,
    isProd,
    clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    devFileDb: !isProd && process.env.DEV_FILE_DB === "true",
    devDbPath: process.env.DEV_DB_PATH || path.resolve(__dirname, "../../.dev-db.json"),
    enableDemoSeed: !isProd && process.env.ENABLE_DEMO_SEED !== "false",
    mongodbUri: process.env.MONGODB_URI || "",
    mlServiceUrl: process.env.ML_SERVICE_URL || "http://127.0.0.1:8000",
    mlServiceKey: process.env.ML_SERVICE_KEY || "",
    mlRequestTimeoutMs: Number(process.env.ML_REQUEST_TIMEOUT_MS || 15000),
  };
}

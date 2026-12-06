import mongoose from "mongoose";
import { getEnv } from "./env.js";

let isConnected = false;

export async function connectDatabase() {
  const env = getEnv();
  if (env.devFileDb) {
    return { mode: "dev-file", path: env.devDbPath };
  }
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is required when DEV_FILE_DB is false.");
  }
  if (isConnected) {
    return { mode: "mongodb" };
  }
  await mongoose.connect(env.mongodbUri);
  isConnected = true;
  return { mode: "mongodb" };
}

export async function disconnectDatabase() {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

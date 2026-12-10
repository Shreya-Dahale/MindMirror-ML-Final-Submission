import axios from "axios";
import { getEnv } from "../config/env.js";

export async function analyzeJournalWithML({ dayText = "", upsetText = "", excitingText = "" }) {
  const env = getEnv();
  if (!env.mlServiceKey) {
    throw new Error("ML_SERVICE_KEY is not configured on the backend server.");
  }

  const response = await axios.post(
    `${env.mlServiceUrl.replace(/\/$/, "")}/analyze`,
    { dayText, upsetText, excitingText },
    {
      headers: {
        "Content-Type": "application/json",
        "X-Service-Key": env.mlServiceKey,
      },
      timeout: env.mlRequestTimeoutMs,
    }
  );

  return response.data;
}

export async function checkMlHealth() {
  const env = getEnv();
  try {
    const response = await axios.get(`${env.mlServiceUrl.replace(/\/$/, "")}/health`, {
      timeout: 3000,
    });
    return response.data;
  } catch (err) {
    return { status: "unreachable", modelLoaded: false, error: err.message };
  }
}

function mlHeaders() {
  const env = getEnv();
  if (!env.mlServiceKey) {
    throw new Error("ML_SERVICE_KEY is not configured on the backend server.");
  }
  return { "Content-Type": "application/json", "X-Service-Key": env.mlServiceKey };
}

/** Personality & Behaviour Profile: question bank (served by the ML service). */
export async function getAssessmentQuestionsFromML() {
  const env = getEnv();
  const response = await axios.get(`${env.mlServiceUrl.replace(/\/$/, "")}/assessment/questions`, {
    headers: mlHeaders(),
    timeout: env.mlRequestTimeoutMs,
  });
  return response.data;
}

/** Personality & Behaviour Profile: score answers (+ optional reflections). */
export async function scoreAssessmentWithML({ responses, descriptive = {} }) {
  const env = getEnv();
  const response = await axios.post(
    `${env.mlServiceUrl.replace(/\/$/, "")}/assessment/score`,
    { responses, descriptive },
    { headers: mlHeaders(), timeout: env.mlRequestTimeoutMs }
  );
  return response.data;
}

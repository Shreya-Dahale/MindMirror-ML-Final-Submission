import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

let getTokenFn = () => null;

export function setAuthTokenProvider(fn) {
  getTokenFn = fn;
}

api.interceptors.request.use((config) => {
  const token = getTokenFn();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function getHealth() {
  const { data } = await api.get("/api/health");
  return data;
}

export async function signupApi(payload) {
  const { data } = await api.post("/api/auth/signup", payload);
  return data;
}

export async function loginApi(payload) {
  const { data } = await api.post("/api/auth/login", payload);
  return data;
}

export async function demoLoginApi() {
  const { data } = await api.post("/api/auth/demo-login");
  return data;
}

export async function forgotPasswordApi(email) {
  const { data } = await api.post("/api/auth/forgot-password", { email });
  return data;
}

export async function resetPasswordApi(payload) {
  const { data } = await api.post("/api/auth/reset-password", payload);
  return data;
}

export async function getMe() {
  const { data } = await api.get("/api/users/me");
  return data;
}

export async function updateMe(payload) {
  const { data } = await api.patch("/api/users/me", payload);
  return data;
}

export async function deleteMe() {
  const { data } = await api.delete("/api/users/me");
  return data;
}

export async function getAssessmentQuestions() {
  const { data } = await api.get("/api/assessments/questions");
  return data;
}

export async function submitAssessment({ responses, descriptive = {} }) {
  const { data } = await api.post("/api/assessments", { responses, descriptive });
  return data;
}

export async function listAssessments() {
  const { data } = await api.get("/api/assessments");
  return data;
}

export async function createJournal(payload) {
  const { data } = await api.post("/api/journals", payload);
  return data;
}

export async function listJournals(params = {}) {
  const { data } = await api.get("/api/journals", { params });
  return data;
}

export async function getJournal(id) {
  const { data } = await api.get(`/api/journals/${id}`);
  return data;
}

export async function updateJournal(id, payload) {
  const { data } = await api.put(`/api/journals/${id}`, payload);
  return data;
}

export async function deleteJournal(id) {
  const { data } = await api.delete(`/api/journals/${id}`);
  return data;
}

export async function retryJournalAnalysis(id) {
  const { data } = await api.post(`/api/journals/${id}/retry-analysis`);
  return data;
}

export async function getInsights(params = {}) {
  const { data } = await api.get("/api/insights", { params });
  return data;
}

export async function getCalendar(month) {
  const { data } = await api.get("/api/calendar", { params: { month } });
  return data;
}

export async function seedFictionalDemo() {
  const { data } = await api.post("/api/demo/seed");
  return data;
}

export default api;

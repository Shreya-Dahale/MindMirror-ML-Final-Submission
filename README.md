# MindMirror — Guided Mood & Well-Being Journal

MindMirror is a three-tier web application for adults (18+) in English, combining guided three-prompt journaling with experimental NLP emotion & theme analysis, a 30-question personality & behaviour profile (psychometric assessment), daily/weekly trends, rule-based suggestions, and an activity calendar.

> [!IMPORTANT]
> **Experimental & Safety Notice:** MindMirror is a self-awareness tool, not a clinical diagnostic tool or emergency service. Emotion percentages, tone splits, Happiness Index, and Tension Signal are experimental indicators. Tele MANAS (India): **14416** or **1-800-891-4416**.

---

## Repository Structure

```text
MindMirror-ML-Final-Submission/
├── client/       # React + Vite + Material UI frontend (Port 5173)
├── server/       # Node.js + Express + MongoDB + Self-Hosted JWT/bcryptjs API (Port 5000)
├── ml-service/   # Python + FastAPI + Fine-tuned DistilRoBERTa ML service (Port 8000)
└── .gitignore
```

---

## Quick Start (Single Command)

Local Dev Mode is preconfigured in `ml-service/.env`, `server/.env`, and `client/.env` using **self-hosted JWT + bcryptjs authentication** and a local JSON dev store (`server/.dev-db.json`), so no external Firebase or Atlas keys are required to run locally.

From the root folder (`MindMirror-ML-Final-Submission/`), run:

```powershell
npm run dev
```

This starts all three services in one terminal with prefixed logs (`[ML]`, `[API]`, `[WEB]`):
- **ML Service:** `http://127.0.0.1:8000`
- **Express Backend:** `http://localhost:5000`
- **React Frontend:** `http://localhost:5173`

Open **http://localhost:5173**, sign up with your own email/password or click **Continue with Demo Account**, and optionally click **Load fictional sample history** on the Dashboard to inspect charts, themes, and calendar activity right away. Press `Ctrl+C` to stop all three services together.

---

## Switching to MongoDB (Local `mongod` or Atlas) & Production Secrets

1. **`server/.env`:**
   - Set `NODE_ENV=production`, `DEV_FILE_DB=false`, `ENABLE_DEMO_SEED=false`.
   - Set a strong random `JWT_SECRET` (e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
   - Set `MONGODB_URI` to your MongoDB Atlas connection string (or `mongodb://127.0.0.1:27017/mindmirror` for local MongoDB).
   - Set `ML_SERVICE_URL` and a strong `ML_SERVICE_KEY` matching `ml-service/.env`.
2. **`client/.env`:**
   - Set `VITE_ENABLE_DEMO_LOGIN=false` and `VITE_API_URL` to your deployed Express backend URL.

---

## Automated Tests

- **ML Service (`27` tests):** `cd ml-service; .\.venv\Scripts\python.exe -m pytest`
- **Express Backend (`6` test suites):** `cd server; npm test`
- **Frontend Production Build:** `cd client; npm run build`

---

## Deploying to Render + Vercel

1. **Render Blueprint (`render.yaml`):** In Render → **New → Blueprint**, connect your GitHub repo. Render provisions `mindmirror-ml` and `mindmirror-api`, auto-generates `JWT_SECRET` and `ML_SERVICE_KEY`, and only asks you to paste `MONGODB_URI` (MongoDB Atlas) and `CLIENT_ORIGIN` (your Vercel URL). *(Switch `mindmirror-ml` to `plan: standard` + `MODEL_TYPE=transformer` in `render.yaml` if deploying DistilRoBERTa instead of the `<512 MB` baseline.)*
2. **Vercel (`client/vercel.json`):** Import the same repo in Vercel with **Root Directory** = `client`, **Framework** = `Vite`, **Build Command** = `npm run build`, **Output Directory** = `dist`, and add `VITE_API_URL` (your `mindmirror-api` Render URL) and `VITE_ENABLE_DEMO_LOGIN=false`. `client/vercel.json` handles React Router SPA rewrites automatically.

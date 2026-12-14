# 🪞 MindMirror

**An emotion-aware journaling and personality profiling application that helps adults understand their emotional patterns and behaviour over time.**

[Live Demo](https://mindmirror-web-vpha.onrender.com/login)

MindMirror combines guided journaling, NLP-based emotion analysis and a personality assessment to help users reflect on their thoughts, emotions and everyday behaviour.

The application is hosted on Render, so the first load may take a little longer if the services have been idle.

## 🔹 Demo Access

You can explore the application using the shared demo account:

| Field | Details |
|---|---|
| Email | `demo@mindmirror.com` |
| Password | `123456` |

Alternatively, click **Continue with Demo Account** on the login page.

Once logged in, click **Load fictional sample history** on the Dashboard to explore mood trends, recurring themes and calendar activity without having to create journal entries yourself.

> **Note:** This is a shared demo account. Please do not enter real or personal information.

## 🔹 Application Preview

Here are some of the main screens of MindMirror.

### Login

<img width="610" height="320" alt="image" src="https://github.com/user-attachments/assets/e827c018-d583-42fc-84f1-549f82fe9d64" />


### Dashboard
<img width="610" height="320" alt="image" src="https://github.com/user-attachments/assets/8eb2662c-654a-495b-89fd-d920b0714272" />


### Guided Journaling and Emotion Analysis

<img width="620" height="320" alt="image" src="https://github.com/user-attachments/assets/8835fc4f-ded7-4bde-ab3d-3f617bab87e2" />


### Personality Assessment

<img width="610" height="320" alt="image" src="https://github.com/user-attachments/assets/5af17667-86c3-4514-bf44-443dcf5594c3" />



### Reflection Profile

<img width="610" height="320" alt="image" src="https://github.com/user-attachments/assets/205f6cdb-4415-4a34-9b79-7754d306697c" />


---

## 🔹 Running Locally

### Prerequisites

- Node.js (current LTS version)
- Python 3
- npm

### Installation

Clone the repository and navigate to the root directory (`MindMirror-ML-Final-Submission/`).

Install the frontend and backend dependencies:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

Set up the Python environment for the ML service:

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..
```

On macOS/Linux, use:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

### Starting the Application

The local development setup uses self-hosted JWT authentication, bcryptjs and a local JSON development store. No external Firebase or Atlas credentials are required for the default setup.

From the project root, run:

```bash
npm run dev
```

This starts all three services:

| Service | Local URL |
|---|---|
| Frontend (React + Vite) | http://localhost:5173 |
| Backend (Express) | http://localhost:5000 |
| ML Service (FastAPI) | http://127.0.0.1:8000 |

Open [http://localhost:5173](http://localhost:5173) in your browser.

The services display their logs with separate prefixes (`[WEB]`, `[API]` and `[ML]`). Press `Ctrl+C` to stop all three.

---

## 🔹 What is MindMirror?

Most mood-tracking applications rely on ratings or simple daily check-ins. While these can be useful, they don't always capture the context behind someone's emotions.

MindMirror takes a different approach by combining journaling with emotion analysis. Users write about their day through three short guided prompts, and the application analyses their responses to identify emotions, recurring themes and patterns over time.

Alongside journaling, MindMirror includes a personality and behaviour assessment that provides another perspective on how users approach everyday situations.

The idea is to make self-reflection more structured and accessible, helping users recognise patterns they might otherwise overlook.

## 🔹 Features

### Guided Journaling

- Three short prompts covering the user's day, things that upset them and things that made them happy or excited.
- A structured space to record thoughts and everyday experiences.
- Journal entries are analysed to identify emotions and recurring themes.

### Emotion and Theme Analysis

- Fine-tuned DistilRoBERTa model that analyses text across 28 emotions.
- Positive, negative and unclear tone classification.
- Automatic theme tagging for topics such as studies, work, sleep, health, family, friends and travel.
- Experimental Happiness Index and Tension Signal calculated using emotion scores.

### Personality and Behaviour Profiling

- A 30-question assessment based on the Big Five (OCEAN) personality framework.
- Additional behaviour scales covering impulsivity, procrastination, coping and help-seeking.
- Classification into one of eight reflection profiles:
  - Steady Planner
  - Curious Explorer
  - Social Connector
  - Quiet Reflector
  - Driven Achiever
  - Sensitive Empath
  - Free Spirit
  - Cautious Perfectionist

The profiles use neutral descriptions and are intended to encourage reflection rather than categorise personalities as good or bad.

### Dashboard and Visualisation

- Daily and weekly mood trends.
- Emotion distribution and recurring themes.
- Journaling activity calendar.
- Gentle, rule-based suggestions based on observed patterns.
- Light and dark themes.
- Fictional sample entries and one-click sample history loading.

### Privacy and Safety

- Consent screen and privacy settings.
- Account deletion functionality.
- Crisis-language detection with a support notice.
- Designed for adults aged 18 and above.

---

## 🔹 How It Works

MindMirror has two primary inputs: journal entries and a personality assessment.

**1. Journaling**

Users respond to three guided prompts about their day, things that upset them and things that made them happy or excited.

**2. Emotion Analysis**

The ML service processes journal entries using a fine-tuned DistilRoBERTa model to identify emotions, determine tone and tag recurring themes.

**3. Personality Assessment**

Users complete a 30-question assessment based on the Big Five personality framework and additional behaviour-related scales. The personality model processes the responses to generate a reflection profile.

**4. Visualisation and Reflection**

The results are presented through the dashboard, which includes mood trends, emotion breakdowns, recurring themes, activity history and gentle suggestions.

---

## 🔹 Psychology Behind the Application

MindMirror uses existing psychological concepts as the foundation for its reflection features.

| Concept | How it is used |
|---|---|
| Expressive writing | Guided journaling through three short prompts |
| Affect labelling | Identifying and naming emotions in journal entries |
| Big Five personality model | Structuring the personality assessment around OCEAN traits |

### The Big Five (OCEAN) Model

| Trait | Description |
|---|---|
| Openness | Openness to new experiences and ideas |
| Conscientiousness | Organisation and self-discipline |
| Extraversion | Sociability and outward engagement |
| Agreeableness | Cooperation and consideration for others |
| Neuroticism | Emotional reactivity, presented through an emotional stability framing |

These traits are combined with additional behaviour scales to generate one of the eight reflection profiles.

The assessment is inspired by the Big Five framework but is not a clinically validated psychometric instrument.

---

## 🔹 Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Material UI |
| Backend | Node.js, Express |
| Database | MongoDB, local JSON development store |
| ML Service | Python, FastAPI |
| Deep Learning | PyTorch, Hugging Face Transformers |
| Emotion Analysis | Fine-tuned DistilRoBERTa |
| Authentication | JWT, bcryptjs |
| Testing | Pytest, backend test suites, frontend production build |

## 🔹 Repository Structure

```text
MindMirror-ML-Final-Submission/
│
├── client/       # React + Vite frontend
├── server/       # Express API and authentication
├── ml-service/   # FastAPI service and ML models
│
└── .gitignore
```

## 🔹 Testing

The project includes automated tests for the ML service and backend, along with a frontend production build check.

**ML Service**

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m pytest
```

**Backend**

```bash
cd server
npm test
```

**Frontend**

```bash
cd client
npm run build
```

---

## 🔹 Future Scope

- **Explainable Emotions:** Highlight words and sentences influencing emotion predictions.
- **Personalised Models:** Adapt emotion analysis to individual writing styles while preserving privacy.
- **Mobile App:** Extend MindMirror to Android and iOS using React Native.
- **Multimodal & Multilingual Journaling:** Add voice-based analysis, wearable signals and support for regional languages.
- **Mood Forecasting:** Identify potential mood trends and early signs of emotional dips.
- **Clinician-in-the-Loop:** Explore expert-reviewed crisis detection and consent-based counsellor support.
- **Journal Management:** Introduce options to delete individual journal entries or clear the entire journal history.

---

## 🔹 Team

Built for **Hackera 2.0 (Erazone)** by:

- Divyanka Dhamale
- Shreya Dahale
- Shreya Janorkar

---

## 🔹 Disclaimer

MindMirror is designed for self-reflection and emotional awareness. It is not a substitute for professional mental health advice or clinical diagnosis.

For mental health support in India, contact **Tele-MANAS: 14416**.

**MindMirror — A mirror for reflection, not a verdict.**

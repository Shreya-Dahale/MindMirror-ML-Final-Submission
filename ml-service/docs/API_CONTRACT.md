# MindMirror ML Service — API Contract & Node.js Integration

The MindMirror ML service is an independent Python FastAPI microservice exposing emotion classification, tone split, experimental indices, and theme tagging over HTTP.

## Authentication
All analysis requests require the `X-Service-Key` HTTP header matching the `ML_SERVICE_KEY` environment variable configured on the ML service.

| Status Code | Meaning |
|---|---|
| `401 Unauthorized` | `X-Service-Key` header is missing |
| `403 Forbidden` | `X-Service-Key` header does not match `ML_SERVICE_KEY` |
| `422 Unprocessable Content` | Invalid request body, non-string field, unknown property, or combined text exceeds `MAX_TEXT_LENGTH` |
| `503 Service Unavailable` | Model failed to load or `ML_SERVICE_KEY` is unconfigured |

---

## Endpoints

### 1. `GET /health`
Public readiness probe returning loaded model metadata (never exposes secrets).

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "mindmirror-ml-service",
  "modelLoaded": true,
  "modelType": "transformer",
  "modelVersion": "mindmirror-distilroberta-goemotions-v1.0.0",
  "labelCount": 28,
  "device": "cpu",
  "maxSequenceLength": 128
}
```

### 2. `POST /analyze`
Analyzes a three-prompt MindMirror journal entry.

**Headers:**
```http
Content-Type: application/json
X-Service-Key: <your-service-key>
```

**Request Body:**
```json
{
  "dayText": "Today I woke up early in the morning to catch my train. The station was crowded, which made me slightly nervous.",
  "upsetText": "Someone had taken my reserved seat and argued rudely with me.",
  "excitingText": "When we reached our destination, the orange sunset looked breathtaking and I felt relieved."
}
```
- `dayText` (`string`, default `""`): Prompt 1 (*What did you do today?*). Used for emotion breakdown, Happiness Index, themes, and **Tension Signal**.
- `upsetText` (`string`, default `""`): Prompt 2 (*What upset you?*). Optional; contributes to emotion breakdown, Happiness Index, and themes.
- `excitingText` (`string`, default `""`): Prompt 3 (*What did you find exciting?*). Optional; contributes to emotion breakdown, Happiness Index, and themes.

**Response Status Values:**
- `"ok"`: At least one emotion score across the journal reached its tuned validation cut-off.
- `"no_clear_result"`: Text was present, but no emotion score met its per-label cut-off (`happinessIndex` is `null`).
- `"no_data"`: All three prompts were empty or whitespace-only (`happinessIndex` and `tensionSignal` are `null`).

---

## Node.js / Express Backend Integration

Add the following environment variables to your MindMirror Node.js backend `.env`:
```env
ML_SERVICE_URL=http://localhost:8000
ML_SERVICE_KEY=your-shared-secret-key
ML_REQUEST_TIMEOUT_MS=15000
```

Example `mlClient.js` using Node 18+ `fetch` (or `axios`):

```javascript
// server/src/services/mlClient.js
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";
const ML_SERVICE_KEY = process.env.ML_SERVICE_KEY;
const ML_TIMEOUT_MS = Number(process.env.ML_REQUEST_TIMEOUT_MS || 15000);

export async function analyzeJournalEntry({ dayText = "", upsetText = "", excitingText = "" }) {
  if (!ML_SERVICE_KEY) {
    throw new Error("ML_SERVICE_KEY is not configured.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ML_TIMEOUT_MS);

  try {
    const response = await fetch(`${ML_SERVICE_URL}/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Service-Key": ML_SERVICE_KEY,
      },
      body: JSON.stringify({ dayText, upsetText, excitingText }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ML service error (${response.status}): ${errorText}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
```

### Handling ML Service Failures Safely (Project Plan Section 11)
In your Express journal controller:
1. Run your crisis-language check immediately on journal save.
2. Save the journal entry in MongoDB first (`analysisStatus: "pending"`).
3. Call `analyzeJournalEntry(...)` with a timeout.
4. If the ML call fails or times out, keep the saved journal entry (`analysisStatus: "failed"`) and allow retry from the UI — **never lose a user's journal entry** and **never log raw journal text**.

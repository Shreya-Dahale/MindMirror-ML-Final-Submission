# MindMirror — ML/NLP Emotion & Journal Analysis Service

Independent Python + PyTorch + Hugging Face + FastAPI ML/NLP microservice for **MindMirror**, providing 28-label multi-label sentence-level emotion classification, tone split, experimental well-being indicators (Happiness Index and Tension Signal), journal theme tagging, and a prototype crisis-language screen.

> [!IMPORTANT]
> **Experimental Notice:** MindMirror emotion percentages, tone splits, Happiness Index, and Tension Signal are experimental self-awareness indicators—not clinically validated measures or medical diagnoses. MindMirror is not an emergency service and never determines that a user is safe.

---

## Project Structure

```text
MindMirror_ML_Final/
├── app/
│   ├── __init__.py
│   ├── calculations.py       # Threshold filtering, emotion %, tone split, Happiness Index, Tension Signal, crisis screen
│   ├── config.py             # Pydantic settings (.env / environment variables)
│   ├── constants.py          # Canonical 28 GoEmotions labels, tone groups, themes, crisis patterns
│   ├── main.py               # FastAPI app (GET /health, POST /analyze, X-Service-Key auth)
│   ├── predict.py            # Transformer & baseline inference + long-text chunk pooling
│   ├── preprocess.py         # Sentence splitting (punctuation & negation preserved), chunking, negation-aware TF-IDF helper
│   ├── schemas.py            # Strict Pydantic request/response contracts
│   └── themes.py             # Keyword-based journal theme tagger (studies, work, sleep, health, family, friends, travel, nature, hobbies, other)
├── data/
│   ├── README.md             # Dataset overview & reproduction command
│   ├── prepare_datasets.py   # Inspection, validation, deduplication & cross-split leakage removal
│   ├── raw/                  # Input MindMirror CSV datasets
│   └── processed/            # Deduplicated 196-sentence eval set, leakage-free GoEmotions parquet splits, dataset_audit.json
├── training/
│   ├── __init__.py
│   ├── utils.py              # Seed control, 28-label encoding, metrics, validation-only threshold tuning
│   ├── train_baseline.py     # Negation-aware Word+Char TF-IDF + One-vs-Rest Logistic Regression
│   ├── train_transformer.py  # Fine-tuned DistilRoBERTa (28-label BCEWithLogitsLoss + class weights)
│   ├── tune_thresholds.py    # Validation-only per-label threshold tuner
│   └── evaluate.py           # Unified held-out evaluation & failure analysis generator
├── models/
│   ├── README.md             # Weight handling & reproduction notes
│   ├── baseline/             # Saved TF-IDF metadata & tuned thresholds (weights gitignored)
│   └── transformer/          # Saved DistilRoBERTa config, tokenizer, tuned thresholds & metadata (weights gitignored)
├── docs/
│   ├── API_CONTRACT.md       # Full API spec, sample payloads, Node.js/Express integration guide
│   ├── DATASET_REPORT.md     # Cleaning audit, leakage prevention, generated/unreviewed data limitations
│   ├── DEPLOYMENT.md         # Local, Docker & production deployment guide
│   ├── EVALUATION_REPORT.md  # Full 28-label P/R/F1 breakdown & real failure examples
│   └── evaluation_results.json
├── scripts/
│   ├── download_models.py    # Downloads & SHA-256 verifies pre-trained model weights from GitHub Releases
│   └── verify_end_to_end.py  # Starts live Uvicorn server, verifies /health, auth, and real journal scenarios
├── tests/
│   ├── conftest.py
│   ├── test_api.py
│   ├── test_calculations.py
│   ├── test_model_inference.py
│   ├── test_preprocess.py
│   └── test_themes.py
├── .env.example
├── .gitignore
├── Dockerfile
├── pytest.ini
└── requirements.txt
```

---

## 1. Datasets & Leakage Prevention

1. **GoEmotions (Simplified, Apache-2.0):** Cleaned & deduplicated into **43,112 train / 5,410 validation / 5,421 test** rows after removing within-split duplicates and cross-split normalized text overlaps (`46` train/val, `37` train/test, `11` val/test).
2. **`mindmirror_journal_sentence_labels.csv`:** Raw file contains `110,000` rows across `5,000` synthetic entries, which deduplicate to **`196` unique authored sentences** (`561.22×` duplication factor; `source: generated`, `review_status: unreviewed`). All `196` unique sentences are kept **strictly out of training** to prevent data leakage and used only as a held-out journal-domain evaluation set (`25` active labels present; `confusion`, `disgust`, `grief` have `0` occurrences).
3. **`mindmirror_journals_5000.csv`:** Validated `5,000` synthetic entries (`2,500` student, `2,500` working; `0` missing values; `0` cross-CSV label or count mismatches).

See [docs/DATASET_REPORT.md](docs/DATASET_REPORT.md) for the complete inspection audit and limitations.

---

## 2. Actual Model Evaluation Results

Thresholds (`0.05`–`0.85`) were tuned exclusively on the GoEmotions **validation** split and frozen before evaluating both held-out test sets:

| Model | Version | GoEmotions Test Macro F1 | GoEmotions Test Micro F1 | MindMirror Eval Macro F1 (28-lbl) | MindMirror Active Macro F1 (25-lbl) | MindMirror Eval Micro F1 |
|---|---|---:|---:|---:|---:|---:|
| TF-IDF + Logistic Regression Baseline | `mindmirror-tfidf-logreg-v1.0.0` | `0.4555` | `0.5638` | `0.4664` | `0.5223` | `0.5318` |
| Fine-tuned Class-Weighted `distilroberta-base` | `mindmirror-distilroberta-goemotions-v1.0.0` | **`0.5179`** | **`0.5835`** | **`0.5089`** | **`0.5699`** | **`0.6245`** |

See [docs/EVALUATION_REPORT.md](docs/EVALUATION_REPORT.md) for per-label precision, recall, F1 across all 28 emotions and real failure examples.

---

## 3. Setup, Training & Running Locally

### Prerequisites
- Python 3.11+

### Installation & Model Download (No Retraining Required)
```bash
git clone --branch final-ml-submission https://github.com/Shreya-Dahale/MindMirror-ML-Final-Submission.git
cd MindMirror-ML-Final-Submission

python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install torch==2.5.1+cpu --index-url https://download.pytorch.org/whl/cpu
pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

# Download & SHA-256 verify trained transformer + baseline weights from GitHub Releases (v1.0.0-models)
python scripts/download_models.py --model all

cp .env.example .env
```
Edit `.env` and set a strong secret for `ML_SERVICE_KEY`:
```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### Optional: Reproduce Data Cleaning, Training & Evaluation From Scratch
*(Binary weight files `*.safetensors` and `*.joblib` are excluded via `.gitignore` per Project Plan Section 8 and published via GitHub Releases `v1.0.0-models`. You can either download them above or retrain deterministically with the commands below.)*

```bash
python data/prepare_datasets.py
python training/train_baseline.py
python training/train_transformer.py --epochs 3 --batch-size 32 --lr 5e-5 --max-train-samples 20000 --use-pos-weights
python training/evaluate.py
```

### Start the FastAPI Service
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Quick API Usage
```bash
curl http://localhost:8000/health

curl -X POST http://localhost:8000/analyze \
  -H "Content-Type: application/json" \
  -H "X-Service-Key: replace-with-your-key" \
  -d '{
    "dayText": "Today I woke up early to catch my train. Traffic made me slightly nervous.",
    "upsetText": "Someone had sat in my reserved seat and argued rudely.",
    "excitingText": "The orange sunset looked breathtaking and I felt relieved."
  }'
```

For full request/response schemas and **Node.js / Express integration code**, see [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

---

## 4. Verification & Testing

Run the full test suite (`27` tests covering API auth, schema validation, empty prompts, negation handling, long text chunking, theme tagging, emotion breakdown calculations, and live model loading):
```bash
pytest
```
Run the end-to-end live server verification script:
```bash
python scripts/verify_end_to_end.py
```

---

## 5. Known Limitations
- **Domain Shift:** Training data comes from GoEmotions (Reddit comments), which differs stylistically from private reflective journaling.
- **Synthetic Evaluation Set:** The `196` unique MindMirror sentences are `generated` and `unreviewed`, missing 3 emotion classes (`confusion`, `disgust`, `grief`).
- **Experimental Indicators:** Emotion percentages, Happiness Index, Tension Signal, and keyword-based theme/crisis checks are experimental and unvalidated clinically.
- **CPU Subsampling:** The final `distilroberta-base` model was fine-tuned on a rare-preserving `20,000`-row subset of the `43,112`-row cleaned GoEmotions training split (`--max-train-samples 20000`) to fit CPU training constraints while retaining 100% of rare-label examples; GPU training on the full `43,112` split (`--max-train-samples 0`) can further improve results.

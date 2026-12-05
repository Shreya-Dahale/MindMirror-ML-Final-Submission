# MindMirror ML Service — Setup, Training & Deployment Guide

## 1. Local Environment Setup
Requires Python 3.11+.

```bash
git clone https://github.com/<your-username>/MindMirror-ML-Final-Submission.git
cd MindMirror-ML-Final-Submission
git checkout final-ml-submission

python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set a strong secret key:
```bash
cp .env.example .env
```
Generate a key:
```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

---

## 2. Reproducing Data Preparation, Training & Evaluation
Large model weight binaries (`*.safetensors`, `*.bin`, `*.joblib`) and `.env` secrets are excluded from Git via `.gitignore` per MindMirror Project Plan Section 8. Run the following pipeline from the project root to reproduce all saved models and metrics from scratch:

```bash
# 1. Clean & deduplicate MindMirror CSVs and prepare leakage-free GoEmotions splits
python data/prepare_datasets.py

# 2. Train TF-IDF + Logistic Regression baseline (saves models/baseline/)
python training/train_baseline.py

# 3. Fine-tune DistilRoBERTa 28-label classifier & tune validation thresholds (saves models/transformer/)
python training/train_transformer.py --epochs 3 --batch-size 32 --lr 3e-5

# 4. Evaluate both models on GoEmotions test & MindMirror deduplicated eval set
python training/evaluate.py
```

---

## 3. Running the FastAPI Service
Start locally with Uvicorn:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Or with Docker:
```bash
docker build -t mindmirror-ml:latest .
docker run -p 8000:8000 --env-file .env mindmirror-ml:latest
```

---

## 4. Production Hosting Notes (Render / Railway / Cloud VM)
1. **Model Weights:** Either bake `models/transformer/` into the Docker image during CI/CD build, mount a persistent disk volume, or download weights from a private Hugging Face model repo / object store on container startup.
2. **Memory Requirements:** Fine-tuned `distilroberta-base` requires ~330 MB disk and ~700–900 MB RAM during inference (at least **1 GB–2 GB RAM** plan recommended; 512 MB free tiers may OOM when loading PyTorch + Transformers). For ultra-low-RAM tiers (<512 MB), set `MODEL_TYPE=baseline` temporarily, while noting baseline metrics differ from the fine-tuned transformer.
3. **Security:** Always keep `POST /analyze` behind `X-Service-Key` and HTTPS; place the service on a private network with the Express backend where supported; never log request payloads containing private journal text.

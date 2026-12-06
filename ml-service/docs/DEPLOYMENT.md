# MindMirror ML Service — Setup, Download, Training & Deployment Guide

## 1. Fresh Clone Setup (No Retraining Required)
Requires Python 3.11+.

```bash
git clone --branch final-ml-submission https://github.com/Shreya-Dahale/MindMirror-ML-Final-Submission.git
cd MindMirror-ML-Final-Submission

python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

# Install CPU-compatible PyTorch first, then remaining dependencies
pip install torch==2.5.1+cpu --index-url https://download.pytorch.org/whl/cpu
pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

# Download & SHA-256 verify the trained transformer + baseline weights from GitHub Releases (v1.0.0-models)
python scripts/download_models.py --model all
```

Copy `.env.example` to `.env` and set a strong secret key:
```bash
cp .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

---

## 2. Optional: Reproducing Training & Evaluation From Scratch
If you want to retrain rather than download the `v1.0.0-models` release artifacts:
```bash
python data/prepare_datasets.py
python training/train_baseline.py
python training/train_transformer.py --epochs 3 --batch-size 32 --lr 5e-5 --max-train-samples 20000 --use-pos-weights
python training/evaluate.py
```

---

## 3. Running the FastAPI Service & Tests
Start locally with Uvicorn:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Run the test suite:
```bash
pytest
```
Or build and run with Docker (installs CPU-only PyTorch and downloads/verifies `v1.0.0-models` weights automatically during image build):
```bash
docker build -t mindmirror-ml:latest .
docker run -p 8000:8000 --env-file .env mindmirror-ml:latest
```

---

## 4. Production Hosting Notes (Render / Railway / Cloud VM)
1. **Model Weights:** `Dockerfile` automatically runs `python scripts/download_models.py --model all` during build so container startup is fast and self-contained. You can also override download URLs with `MINDMIRROR_TRANSFORMER_WEIGHTS_URL` / `MINDMIRROR_BASELINE_WEIGHTS_URL`.
2. **Memory Requirements:** Fine-tuned `distilroberta-base` requires ~330 MB disk and ~700–900 MB RAM during inference (at least **1 GB–2 GB RAM** plan recommended). For low-RAM tiers (<512 MB), set `MODEL_TYPE=baseline`.
3. **Security:** Always keep `POST /analyze` behind `X-Service-Key` and HTTPS; never log request payloads containing private journal text.

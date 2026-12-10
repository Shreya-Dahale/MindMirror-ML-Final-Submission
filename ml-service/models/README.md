# MindMirror Saved Models

This directory stores trained model artifacts, tokenizers, tuned validation thresholds, and model metadata.

## Subdirectories
- `models/baseline/`: TF-IDF (negation-aware word + char n-grams) + One-vs-Rest Logistic Regression (`baseline_pipeline.joblib`, `thresholds.json`, `model_metadata.json`).
- `models/transformer/`: Fine-tuned `distilroberta-base` 28-label multi-label classifier, tokenizer files, `thresholds.json`, and `model_metadata.json`.

## Downloading Pre-trained Model Weights (No Retraining Required)
Per MindMirror Project Plan Section 8, binary model weights (`*.safetensors`, `*.joblib`) are excluded from Git via `.gitignore` and hosted as verified release assets on GitHub Releases (`v1.0.0-models`).

After cloning the repository, download and SHA-256 verify both model weights with:
```bash
python scripts/download_models.py --model all
```
Options:
- `--model transformer` — download only `models/transformer/model.safetensors` (`313.35 MB`)
- `--model baseline` — download only `models/baseline/baseline_pipeline.joblib` (`20.74 MB`)
- `--force` — re-download even if local SHA-256 already matches

## Optional: Reproducing Training From Scratch
```bash
python data/prepare_datasets.py
python training/train_baseline.py
python training/train_transformer.py --epochs 3 --batch-size 32 --lr 5e-5 --max-train-samples 20000 --use-pos-weights
python training/evaluate.py
```

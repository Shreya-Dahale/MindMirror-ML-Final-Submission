# MindMirror Saved Models

This directory stores trained model artifacts, tokenizers, tuned validation thresholds, and model metadata.

## Subdirectories
- `models/baseline/`: TF-IDF (negation-aware word + char n-grams) + One-vs-Rest Logistic Regression (`baseline_pipeline.joblib`, `thresholds.json`, `model_metadata.json`).
- `models/transformer/`: Fine-tuned `distilroberta-base` 28-label multi-label classifier, tokenizer files, `thresholds.json`, and `model_metadata.json`.

## Large Weight Handling
Per MindMirror Project Plan Section 8, binary model weights (`*.safetensors`, `*.bin`, `*.pt`, `*.joblib`) are excluded from Git via `.gitignore`. Configuration, tokenizer vocabulary, tuned thresholds, and metadata are version-controlled, and full weights can be reproduced deterministically from scratch using:

```bash
python data/prepare_datasets.py
python training/train_baseline.py
python training/train_transformer.py
python training/evaluate.py
```

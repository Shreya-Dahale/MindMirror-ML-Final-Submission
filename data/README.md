# MindMirror Datasets Documentation

## 1. Datasets Used
| Dataset | Role | Size | Source & License | Status |
|---|---|---|---|---|
| **GoEmotions (Simplified)** | Primary multi-label emotion training, validation, and held-out test | 43,112 train / 5,410 val / 5,421 test (after deduplication & overlap removal) | `google-research-datasets/go_emotions` (`simplified`), Apache-2.0 | Human-annotated English Reddit comments (28 labels) |
| **MindMirror Sentence Labels (`mindmirror_journal_sentence_labels.csv`)** | Cleaned, deduplicated journal-domain held-out evaluation set | 110,000 raw rows → **196 unique deduplicated sentences** | Provided MindMirror input bundle | `source: generated`, `review_status: unreviewed` |
| **MindMirror Journals (`mindmirror_journals_5000.csv`)** | Full 3-prompt journal validation (themes, word counts, positive/negative counts) | 5,000 synthetic entries (2,500 `student`, 2,500 `working`) | Provided MindMirror input bundle | `source: generated_from_authored_sentences`, `review_status: unreviewed` |

## 2. Reproducing Data Cleaning
```bash
python data/prepare_datasets.py
```
Outputs:
- `data/processed/mindmirror_unique_sentences.csv` (196 deduplicated journal sentences)
- `data/processed/goemotions/{train,validation,test}.parquet` (leakage-free splits)
- `data/processed/dataset_audit.json` (complete inspection & overlap audit)

See [docs/DATASET_REPORT.md](../docs/DATASET_REPORT.md) for the full cleaning, leakage-prevention, and limitations report.

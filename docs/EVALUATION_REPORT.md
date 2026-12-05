# MindMirror ML Evaluation Report

This report contains **actual measured metrics** from evaluating both trained models on two strictly held-out test sets (zero train/test overlap):
1. **GoEmotions Held-Out Test Split** (all 28 emotion labels, real Reddit comments).
2. **MindMirror Deduplicated Journal Sentence Set** (`196` unique authored sentences extracted from `mindmirror_journal_sentence_labels.csv` after removing `109,804` duplicate rows; `25` active labels present, `3` labels absent: `confusion`, `disgust`, `grief`).

> [!NOTE]
> Per MindMirror Project Plan Section 5.5, per-label thresholds were tuned exclusively on the GoEmotions **validation** split and frozen prior to running this final held-out evaluation.

## 1. Overall Comparison

| Model | Version | GoEmotions Test Macro F1 | GoEmotions Test Micro F1 | MindMirror Eval Macro F1 (28-lbl) | MindMirror Active Macro F1 (25-lbl) | MindMirror Eval Micro F1 |
|---|---|---:|---:|---:|---:|---:|
| TF-IDF + Logistic Regression Baseline | `mindmirror-tfidf-logreg-v1.0.0` | 0.4555 | 0.5638 | 0.4664 | 0.5223 | 0.5318 |
| Fine-tuned DistilRoBERTa | `mindmirror-distilroberta-goemotions-v1.0.0` | 0.5179 | 0.5835 | 0.5089 | 0.5699 | 0.6245 |

## 2. Per-Label Precision, Recall, and F1 (GoEmotions Held-Out Test)

| Label | Support | Baseline P | Baseline R | Baseline F1 | Transformer P | Transformer R | Transformer F1 | Tuned Threshold (Transformer) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `admiration` | 504 | 0.5883 | 0.7202 | 0.6476 | 0.6510 | 0.7440 | 0.6944 | 0.60 |
| `amusement` | 264 | 0.7558 | 0.8674 | 0.8078 | 0.7649 | 0.8750 | 0.8163 | 0.65 |
| `anger` | 198 | 0.4408 | 0.4697 | 0.4548 | 0.5030 | 0.4192 | 0.4573 | 0.75 |
| `annoyance` | 320 | 0.2905 | 0.3531 | 0.3188 | 0.3053 | 0.4875 | 0.3755 | 0.50 |
| `approval` | 351 | 0.2736 | 0.3960 | 0.3236 | 0.3862 | 0.4160 | 0.4005 | 0.50 |
| `caring` | 134 | 0.2899 | 0.2985 | 0.2941 | 0.3268 | 0.3731 | 0.3484 | 0.65 |
| `confusion` | 153 | 0.3659 | 0.4902 | 0.4190 | 0.3258 | 0.4706 | 0.3850 | 0.60 |
| `curiosity` | 284 | 0.4472 | 0.5669 | 0.5000 | 0.4416 | 0.7852 | 0.5653 | 0.50 |
| `desire` | 83 | 0.5556 | 0.3614 | 0.4380 | 0.5375 | 0.5181 | 0.5276 | 0.80 |
| `disappointment` | 151 | 0.2689 | 0.2119 | 0.2370 | 0.2429 | 0.3974 | 0.3015 | 0.45 |
| `disapproval` | 267 | 0.3191 | 0.4757 | 0.3820 | 0.2843 | 0.5206 | 0.3677 | 0.50 |
| `disgust` | 123 | 0.5769 | 0.3659 | 0.4478 | 0.4793 | 0.4715 | 0.4754 | 0.80 |
| `embarrassment` | 37 | 0.4375 | 0.1892 | 0.2642 | 0.6250 | 0.4054 | 0.4918 | 0.65 |
| `excitement` | 102 | 0.4615 | 0.3529 | 0.4000 | 0.3983 | 0.4608 | 0.4273 | 0.80 |
| `fear` | 78 | 0.6400 | 0.6154 | 0.6275 | 0.5545 | 0.7179 | 0.6257 | 0.80 |
| `gratitude` | 351 | 0.9399 | 0.8917 | 0.9152 | 0.9369 | 0.8889 | 0.9123 | 0.80 |
| `grief` | 6 | 0.5000 | 0.1667 | 0.2500 | 0.6667 | 0.3333 | 0.4444 | 0.35 |
| `joy` | 160 | 0.5357 | 0.5625 | 0.5488 | 0.5150 | 0.6438 | 0.5722 | 0.55 |
| `love` | 237 | 0.7461 | 0.8059 | 0.7748 | 0.7545 | 0.8819 | 0.8132 | 0.65 |
| `nervousness` | 23 | 0.2857 | 0.0870 | 0.1333 | 0.5385 | 0.3043 | 0.3889 | 0.65 |
| `optimism` | 186 | 0.6111 | 0.5323 | 0.5690 | 0.5810 | 0.5591 | 0.5699 | 0.70 |
| `pride` | 16 | 0.6667 | 0.1250 | 0.2105 | 0.8750 | 0.4375 | 0.5833 | 0.40 |
| `realization` | 145 | 0.3824 | 0.2690 | 0.3158 | 0.4444 | 0.1655 | 0.2412 | 0.60 |
| `relief` | 11 | 1.0000 | 0.0909 | 0.1667 | 0.4286 | 0.2727 | 0.3333 | 0.60 |
| `remorse` | 56 | 0.6056 | 0.7679 | 0.6772 | 0.5319 | 0.8929 | 0.6667 | 0.65 |
| `sadness` | 156 | 0.5669 | 0.4615 | 0.5088 | 0.5139 | 0.4744 | 0.4933 | 0.70 |
| `surprise` | 141 | 0.4648 | 0.4681 | 0.4664 | 0.5092 | 0.5887 | 0.5461 | 0.60 |
| `neutral` | 1786 | 0.5345 | 0.8449 | 0.6548 | 0.6188 | 0.7497 | 0.6780 | 0.35 |

## 3. Per-Label Performance on MindMirror Unique Journal Sentences (196 sentences)

| Label | Support | Baseline F1 | Transformer P | Transformer R | Transformer F1 |
|---|---:|---:|---:|---:|---:|
| `admiration` | 6 | 0.3077 | 0.3846 | 0.8333 | 0.5263 |
| `amusement` | 7 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| `anger` | 1 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| `annoyance` | 19 | 0.5143 | 0.9000 | 0.4737 | 0.6207 |
| `approval` | 1 | 0.1250 | 0.0000 | 0.0000 | 0.0000 |
| `caring` | 1 | 0.5000 | 0.0000 | 0.0000 | 0.0000 |
| `confusion` | 0 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| `curiosity` | 5 | 0.5714 | 1.0000 | 0.4000 | 0.5714 |
| `desire` | 4 | 0.6000 | 0.4286 | 0.7500 | 0.5455 |
| `disappointment` | 13 | 0.2963 | 0.2174 | 0.3846 | 0.2778 |
| `disapproval` | 5 | 0.4444 | 0.5000 | 0.6000 | 0.5455 |
| `disgust` | 0 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| `embarrassment` | 8 | 0.6667 | 1.0000 | 0.6250 | 0.7692 |
| `excitement` | 7 | 0.6000 | 1.0000 | 0.5714 | 0.7273 |
| `fear` | 3 | 0.8571 | 0.2500 | 1.0000 | 0.4000 |
| `gratitude` | 8 | 0.5455 | 1.0000 | 0.7500 | 0.8571 |
| `grief` | 0 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| `joy` | 20 | 0.7317 | 0.5000 | 0.7500 | 0.6000 |
| `love` | 2 | 0.6667 | 1.0000 | 0.5000 | 0.6667 |
| `nervousness` | 14 | 0.3529 | 1.0000 | 0.5714 | 0.7273 |
| `optimism` | 6 | 0.9091 | 0.8333 | 0.8333 | 0.8333 |
| `pride` | 4 | 0.4000 | 1.0000 | 0.7500 | 0.8571 |
| `realization` | 1 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| `relief` | 12 | 0.0000 | 1.0000 | 0.6667 | 0.8000 |
| `remorse` | 7 | 0.6000 | 1.0000 | 0.4286 | 0.6000 |
| `sadness` | 3 | 0.5714 | 0.2000 | 0.6667 | 0.3077 |
| `surprise` | 7 | 0.2222 | 0.5000 | 0.1429 | 0.2222 |
| `neutral` | 48 | 0.5755 | 0.6984 | 0.9167 | 0.7928 |

## 4. Truncation Check (`max_length = 128`)
- GoEmotions test truncated sequences: `1` / `5421`
- MindMirror journal sentences truncated: `0` / `196`

## 5. Failure Examples (Transformer on MindMirror Journal Sentences)

### Example 1
- **Text:** "A cool breeze was blowing when I stepped out, and it felt lovely."
- **True Labels:** `joy`
- **Predicted Labels:** `admiration`
- **Top 3 Raw Scores:** admiration (0.901), joy (0.460), love (0.353)

### Example 2
- **Text:** "A little later another person repeated a very similar suggestion."
- **True Labels:** `surprise`
- **Predicted Labels:** `neutral`
- **Top 3 Raw Scores:** neutral (0.787), approval (0.428), realization (0.127)

### Example 3
- **Text:** "By the afternoon I developed a headache and found it hard to focus."
- **True Labels:** `disappointment`
- **Predicted Labels:** `none`
- **Top 3 Raw Scores:** nervousness (0.597), sadness (0.580), fear (0.451)

### Example 4
- **Text:** "By the end I was relieved that I had managed to finish it."
- **True Labels:** `relief`
- **Predicted Labels:** `joy, relief`
- **Top 3 Raw Scores:** joy (0.780), relief (0.641), approval (0.304)

### Example 5
- **Text:** "During a meeting I was interrupted while explaining an idea to the team."
- **True Labels:** `annoyance`
- **Predicted Labels:** `neutral`
- **Top 3 Raw Scores:** neutral (0.804), realization (0.251), disappointment (0.167)

### Example 6
- **Text:** "During the break my classmate shared some snacks with me, and I appreciated it."
- **True Labels:** `gratitude`
- **Predicted Labels:** `admiration`
- **Top 3 Raw Scores:** admiration (0.967), love (0.261), approval (0.202)

### Example 7
- **Text:** "During the break my colleague shared some snacks with me, and I appreciated it."
- **True Labels:** `gratitude`
- **Predicted Labels:** `admiration`
- **Top 3 Raw Scores:** admiration (0.969), gratitude (0.213), approval (0.202)

### Example 8
- **Text:** "During the first class I finally understood a concept that had confused me before."
- **True Labels:** `realization, relief`
- **Predicted Labels:** `confusion`
- **Top 3 Raw Scores:** confusion (0.780), realization (0.454), surprise (0.361)

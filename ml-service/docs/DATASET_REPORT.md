# MindMirror Dataset Inspection, Cleaning & Limitations Report

## 1. Inspection Summary

### 1.1 `mindmirror_journal_sentence_labels.csv`
- **Raw shape:** `110,000` rows × `7` columns (`entry_id`, `prompt_type`, `sentence_no`, `text`, `emotion_labels`, `source`, `review_status`).
- **Missing values:** `0` across all columns.
- **Unique entries:** `5,000` (`MM00001`–`MM05000`), `22` sentences per entry (`13` `day`, `4` `upset`, `5` `exciting`).
- **Critical duplication finding:** Only **`196` unique normalized sentences** exist across all `110,000` rows (an average duplication factor of **`561.22×`**).
- **Label integrity:** `0` invalid labels outside the 28-label GoEmotions taxonomy; `0` label contradictions or prompt-type contradictions across duplicate sentences; `16` of the `196` unique sentences carry multiple emotion labels (pipe-delimited `|`).
- **Taxonomy coverage gap:** Only **`25` of `28`** GoEmotions labels appear in the 196 unique sentences. Three labels—`confusion`, `disgust`, and `grief`—have **`0` examples**, and several labels (`anger`, `approval`, `caring`, `realization`) appear in only `1` unique sentence.

### 1.2 `mindmirror_journals_5000.csv`
- **Raw shape:** `5,000` rows × `14` columns (`entry_id`, `persona`, `day_text`, `upset_text`, `exciting_text`, `word_count`, `day_themes`, `upset_theme`, `exciting_theme`, `emotions_present`, `positive_label_count`, `negative_label_count`, `source`, `review_status`).
- **Missing values:** `0` across all columns.
- **Duplicate checks:** `0` duplicate `entry_id`s; `0` duplicate `(day_text, upset_text, exciting_text)` tuples.
- **Cross-CSV consistency:** Cross-checking all `5,000` journals against `mindmirror_journal_sentence_labels.csv` yielded **`0` mismatches** on `positive_label_count`, **`0` mismatches** on `negative_label_count`, and **`0` mismatches** on `emotions_present` (non-neutral emotions).
- **Length & Personas:** `2,500` `student` and `2,500` `working` entries; word counts range from `262` to `320` (mean `290.59`).

### 1.3 GoEmotions (Simplified)
- **Raw splits:** `43,410` train / `5,426` validation / `5,427` test, covering all **`28` labels** (27 emotions + `neutral`).
- **Label order verification:** Verified exact 0–27 index alignment with MindMirror's canonical `EMOTION_LABELS`.
- **Cross-split & within-split deduplication:** Removed exact normalized duplicates within splits and eliminated cross-split overlaps from `train` (`46` vs validation, `37` vs test, `0` vs MindMirror unique sentences) and from `validation` (`11` vs test), yielding **`43,112` train / `5,410` validation / `5,421` test** rows with strictly zero overlap.

---

## 2. Leakage Prevention Strategy
1. **Why naive splitting of `mindmirror_journal_sentence_labels.csv` fails:** Splitting the 110,000-row CSV randomly or even by `entry_id` leaks the exact same 196 sentences into both training and test splits, producing artificially inflated ~99–100% F1 scores that do not generalize to unseen user text.
2. **How MindMirror prevents leakage:**
   - All `109,804` duplicate sentence rows are collapsed to **`196` unique sentences** (`data/processed/mindmirror_unique_sentences.csv`).
   - Consistent with MindMirror Project Plan Sections 5.1, 5.3, and 5.5, training and validation threshold tuning use **GoEmotions (simplified)** exclusively, while the `196` unique MindMirror journal sentences are kept **strictly out of training** as a pure held-out journal-domain evaluation set.
   - Cross-split normalized text overlap checks confirm **zero text overlap** across GoEmotions train, validation, test, and MindMirror evaluation sets.

---

## 3. Documented Data Limitations
1. **Generated & Unreviewed Synthetic Data:** Both `mindmirror_journal_sentence_labels.csv` (`source: generated`, `review_status: unreviewed`) and `mindmirror_journals_5000.csv` (`source: generated_from_authored_sentences`, `review_status: unreviewed`) are synthetic and have **not** been independently double-annotated or clinically reviewed.
2. **Low Lexical Diversity (196 Unique Sentences):** Although `5,000` journals appear distinct at the entry level, they are combinatorial assemblies of only `196` underlying sentences. Models must not be trained on the repeated 110k rows or evaluated without deduplication.
3. **Missing Emotion Classes & Severe Class Imbalance:** `confusion`, `disgust`, and `grief` have zero representation in the MindMirror CSVs; GoEmotions also exhibits strong class imbalance (`neutral` = `14,153` train examples vs `grief` = `77`, `pride` = `110`, `relief` = `153`, `nervousness` = `164`).
4. **Domain Shift (Reddit vs. Private Journals):** GoEmotions consists of public Reddit comments, which differ in tone, slang, and context from reflective first-person journaling. Strong GoEmotions F1 does not automatically guarantee equal accuracy across diverse real-world journal writers.
5. **Fixed Template Structure in Synthetic Journals:** Synthetic journals always contain 13 `day`, 4 `upset`, and 5 `exciting` sentences (~290 words) with two personas (`student`, `working`), whereas real MindMirror users may write 1 sentence, skip prompts 2/3, use sarcasm, or write much longer/shorter entries.

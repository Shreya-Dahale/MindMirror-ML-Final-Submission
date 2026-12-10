"""Train the Personality & Behaviour profile classifier and save its parameters.

    python data/generate_psychometric_dataset.py        # once, creates the CSV
    python training/train_psychometric.py               # trains + evaluates + saves

Model: multinomial logistic regression over the 30 direction-aligned (reverse-keyed) Likert
answers, standardised. Training adds a copy of the training rows with 0-6 random answers
masked (replaced by the training mean) so the model stays usable when a user skips items.

Saved to models/psychometric/:
    params.json          weights, intercepts, scaler mean/std, class order  (used by the API, NumPy only)
    model.joblib         the scikit-learn estimator (git-ignored; optional)
    model_metadata.json  versions, data summary, hyper-parameters
    evaluation.json      test metrics, baselines, per-scale reliability, confusion matrix
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.psychometric import PsychometricModel  # noqa: E402
from app.psychometric_bank import (  # noqa: E402
    ARCHETYPE_IDS,
    ITEM_IDS,
    ITEMS_BY_SCALE,
    LIKERT_BY_ID,
    PERSONALITY_IDS,
    SCALE_IDS,
)

DATA_CSV = ROOT / "data" / "psychometric" / "synthetic_respondents.csv"
OUT_DIR = ROOT / "models" / "psychometric"
MODEL_VERSION = "psychometric-logreg-v1.1.0"
SEED = 42


def aligned(df: pd.DataFrame) -> np.ndarray:
    """Reverse-key so a higher number always means 'more of the scale'."""
    cols = []
    for iid in ITEM_IDS:
        v = df[iid].to_numpy(dtype=float)
        cols.append(6 - v if LIKERT_BY_ID[iid]["reverse"] else v)
    return np.column_stack(cols)


def scale_scores(X: np.ndarray) -> np.ndarray:
    """(n, 10) rule-based scale scores (0-100) from aligned items."""
    out = []
    for sid in SCALE_IDS:
        idx = [ITEM_IDS.index(i["id"]) for i in ITEMS_BY_SCALE[sid]]
        out.append((X[:, idx].mean(axis=1) - 1) / 4 * 100)
    return np.column_stack(out)


def mask_rows(X: np.ndarray, mean: np.ndarray, rng: np.random.Generator, max_missing: int = 6) -> np.ndarray:
    Xm = X.copy()
    for r in range(Xm.shape[0]):
        k = int(rng.integers(0, max_missing + 1))
        if k:
            cols = rng.choice(X.shape[1], size=k, replace=False)
            Xm[r, cols] = mean[cols]
    return Xm


def cronbach_alpha(items: np.ndarray) -> float:
    k = items.shape[1]
    var_sum = items.var(axis=0, ddof=1).sum()
    total_var = items.sum(axis=1).var(ddof=1)
    return float(k / (k - 1) * (1 - var_sum / total_var))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=str(DATA_CSV))
    ap.add_argument("--out", default=str(OUT_DIR))
    args = ap.parse_args()

    csv = Path(args.csv)
    if not csv.exists():
        sys.exit(f"Dataset not found: {csv}\nRun: python data/generate_psychometric_dataset.py")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(SEED)

    df = pd.read_csv(csv)
    tr, va, te = (df[df.split == s].reset_index(drop=True) for s in ("train", "val", "test"))
    classes = list(ARCHETYPE_IDS)
    cidx = {c: i for i, c in enumerate(classes)}
    X_tr, X_va, X_te = aligned(tr), aligned(va), aligned(te)
    y_tr, y_va, y_te = (d["archetype"].map(cidx).to_numpy() for d in (tr, va, te))

    mean = X_tr.mean(axis=0)
    std = X_tr.std(axis=0)
    std[std == 0] = 1.0

    # --- augment training set with masked copy -------------------------------------
    X_aug = np.vstack([X_tr, mask_rows(X_tr, mean, rng)])
    y_aug = np.concatenate([y_tr, y_tr])
    Z = lambda X: (X - mean) / std  # noqa: E731

    # --- tune C on validation (with a masked copy of val for realism) --------------
    X_va_masked = mask_rows(X_va, mean, np.random.default_rng(SEED + 1))
    best = (None, -1.0)
    tuning = {}
    for C in (0.003, 0.01, 0.03, 0.1, 0.3, 1.0, 3.0, 10.0):
        m = LogisticRegression(C=C, max_iter=3000, random_state=SEED).fit(Z(X_aug), y_aug)
        score = 0.5 * (f1_score(y_va, m.predict(Z(X_va)), average="macro")
                       + f1_score(y_va, m.predict(Z(X_va_masked)), average="macro"))
        tuning[str(C)] = round(float(score), 4)
        if score > best[1]:
            best = (C, score)
    C_best = best[0]
    model = LogisticRegression(C=C_best, max_iter=3000, random_state=SEED).fit(Z(X_aug), y_aug)

    # --- compare against non-linear models (reported only; the API ships the linear model) ---
    from sklearn.ensemble import HistGradientBoostingClassifier
    from sklearn.neural_network import MLPClassifier
    comparison = {}
    for name, est in (
        ("mlp_64_32", MLPClassifier((64, 32), alpha=1e-2, max_iter=400, early_stopping=True, random_state=SEED)),
        ("hist_gradient_boosting", HistGradientBoostingClassifier(max_depth=4, learning_rate=0.08, max_iter=200, random_state=SEED)),
    ):
        est.fit(Z(X_aug), y_aug)
        pc = est.predict(Z(X_va))
        comparison[name] = {"val_accuracy": round(accuracy_score(y_va, pc), 4),
                            "val_macro_f1": round(f1_score(y_va, pc, average="macro"), 4)}
    pv = model.predict(Z(X_va))
    comparison["logistic_regression_chosen"] = {"val_accuracy": round(accuracy_score(y_va, pv), 4),
                                                "val_macro_f1": round(f1_score(y_va, pv, average="macro"), 4)}

    # --- test evaluation -----------------------------------------------------------
    pred = model.predict(Z(X_te))
    proba = model.predict_proba(Z(X_te))
    top2 = float(np.mean([y in np.argsort(-p)[:2] for y, p in zip(y_te, proba)]))
    stress = {}
    for k in (0, 3, 6):
        Xm = mask_rows(X_te, mean, np.random.default_rng(SEED + 10 + k), max_missing=k) if k else X_te
        if k:  # exactly k missing per row
            Xm = X_te.copy()
            r = np.random.default_rng(SEED + 10 + k)
            for i in range(Xm.shape[0]):
                cols = r.choice(Xm.shape[1], size=k, replace=False)
                Xm[i, cols] = mean[cols]
        p = model.predict(Z(Xm))
        stress[f"{k}_missing"] = {"accuracy": round(accuracy_score(y_te, p), 4),
                                  "macro_f1": round(f1_score(y_te, p, average="macro"), 4)}

    # --- baseline: nearest centroid on the 5 personality rule scores ---------------
    S_tr, S_te = scale_scores(X_tr), scale_scores(X_te)
    pcols = [SCALE_IDS.index(s) for s in PERSONALITY_IDS]
    centroids = np.vstack([S_tr[y_tr == k][:, pcols].mean(axis=0) for k in range(len(classes))])
    base_pred = np.argmin(((S_te[:, pcols][:, None, :] - centroids[None]) ** 2).sum(axis=2), axis=1)
    majority = np.bincount(y_tr).argmax()

    # --- psychometric sanity checks (on training split) ----------------------------
    reliability = {}
    for sid in SCALE_IDS:
        idx = [ITEM_IDS.index(i["id"]) for i in ITEMS_BY_SCALE[sid]]
        reliability[sid] = round(cronbach_alpha(X_tr[:, idx]), 3)
    # does the rule score recover the (known) latent trait?  (test split)
    validity = {sid: round(float(np.corrcoef(S_te[:, SCALE_IDS.index(sid)], te[f"z_{sid}"])[0, 1]), 3)
                for sid in SCALE_IDS}

    # --- save parameters -----------------------------------------------------------
    params = {
        "model_version": MODEL_VERSION,
        "model_type": "multinomial_logistic_regression",
        "aligned_features": True,
        "feature_ids": list(ITEM_IDS),
        "classes": classes,
        "mean": mean.round(6).tolist(),
        "std": std.round(6).tolist(),
        "coef": model.coef_.round(6).tolist(),
        "intercept": model.intercept_.round(6).tolist(),
    }
    (out / "params.json").write_text(json.dumps(params, indent=2), encoding="utf-8")
    joblib.dump(model, out / "model.joblib")

    # --- verify the NumPy inference matches scikit-learn ---------------------------
    np_model = PsychometricModel.load(out)
    assert np_model is not None
    sample = te.iloc[:300]
    diffs = []
    for _, row in sample.iterrows():
        resp = {iid: int(row[iid]) for iid in ITEM_IDS}
        p_np = np_model.predict_proba(resp)
        p_sk = model.predict_proba(Z(aligned(row.to_frame().T.astype({i: float for i in ITEM_IDS}))))[0]
        diffs.append(float(np.abs(p_np - p_sk).max()))
    max_diff = max(diffs)
    assert max_diff < 1e-4, f"NumPy/sklearn mismatch: {max_diff}"

    metadata = {
        "model_version": MODEL_VERSION,
        "trained_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "numpy_version": np.__version__,
        "seed": SEED,
        "data": {"csv": str(csv.name), "train": int(len(tr)), "val": int(len(va)), "test": int(len(te)),
                 "source": "synthetic (see data/psychometric/dataset_audit.json)"},
        "hyperparameters": {"C": C_best, "max_iter": 3000, "train_augmentation": "masked copy, 0-6 items"},
        "numpy_vs_sklearn_max_abs_prob_diff": round(max_diff, 8),
        "limitations": "Trained and evaluated on simulated respondents; metrics show pipeline "
                       "correctness, not real-world validity.",
    }
    (out / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    evaluation = {
        "test": {"n": int(len(te)), "accuracy": round(accuracy_score(y_te, pred), 4),
                 "macro_f1": round(f1_score(y_te, pred, average="macro"), 4), "top2_accuracy": round(top2, 4)},
        "missing_answer_stress_test": stress,
        "baselines": {
            "majority_class_accuracy": round(float(np.mean(y_te == majority)), 4),
            "nearest_centroid_on_5_personality_scores": {
                "accuracy": round(accuracy_score(y_te, base_pred), 4),
                "macro_f1": round(f1_score(y_te, base_pred, average="macro"), 4)},
        },
        "per_class_f1": {c: round(float(f), 4) for c, f in zip(classes, f1_score(y_te, pred, average=None))},
        "confusion_matrix": {"labels": classes, "matrix": confusion_matrix(y_te, pred).tolist()},
        "validation_C_search": tuning,
        "model_comparison_on_validation": comparison,
        "scale_reliability_cronbach_alpha": reliability,
        "rule_score_vs_latent_trait_correlation": validity,
        "caveat": "All numbers are on synthetic respondents.",
    }
    (out / "evaluation.json").write_text(json.dumps(evaluation, indent=2), encoding="utf-8")

    t = evaluation["test"]
    print(f"Saved -> {out}")
    print(f"C={C_best}  test acc={t['accuracy']}  macro-F1={t['macro_f1']}  top-2={t['top2_accuracy']}")
    print("missing-answer stress:", stress)
    print("baseline centroid:", evaluation["baselines"]["nearest_centroid_on_5_personality_scores"])
    print("alpha:", reliability)
    print("NumPy vs sklearn max diff:", max_diff)


if __name__ == "__main__":
    main()

"""Generate a SYNTHETIC respondent dataset for the Personality & Behaviour Profile.

Why synthetic?  There is no public dataset that uses MindMirror's own 30 items, and real
user answers must never be committed. So we simulate respondents from a latent-trait model:

1. Pick a profile (archetype) and draw the five personality traits (O, C, E, A, S) around
   that profile's prototype (z-scores) with Gaussian noise.
2. Derive five behaviour tendencies from the traits plus independent noise, using
   effect directions reported in the personality literature (e.g. low Conscientiousness ->
   more impulsivity/procrastination; low Emotional Stability -> more avoidant coping).
3. Generate each Likert answer from its scale's latent score with a factor loading,
   per-person "yes-saying" bias, item noise, reverse-keying, and ~3% careless responders.

The file is therefore a controlled test bed for the training pipeline and API, NOT evidence
about real people. Real pilot data (see docs/PSYCHOMETRIC.md) must replace it before any
validity claim is made.

Usage (from ml-service/):
    python data/generate_psychometric_dataset.py --n 15000 --seed 42
Outputs:
    data/psychometric/synthetic_respondents.csv
    data/psychometric/dataset_audit.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.psychometric_bank import (  # noqa: E402
    ARCHETYPE_IDS,
    ITEM_IDS,
    LIKERT_BY_ID,
    PROTOTYPES,
    SCALE_IDS,
)

TRAIT_ORDER = ("openness", "conscientiousness", "extraversion", "agreeableness", "stability")
OUT_DIR = ROOT / "data" / "psychometric"

TRAIT_NOISE_SD = 0.55      # spread of respondents around their profile prototype
BEHAVIOUR_NOISE_SD = 0.80  # behaviour not fully determined by traits
TRAIT_CORR = np.array([  # mild real-world trait intercorrelations (O,C,E,A,S)
    [1.00, 0.10, 0.25, 0.10, 0.10],
    [0.10, 1.00, 0.10, 0.20, 0.25],
    [0.25, 0.10, 1.00, 0.15, 0.20],
    [0.10, 0.20, 0.15, 1.00, 0.25],
    [0.10, 0.25, 0.20, 0.25, 1.00],
])
LOADING = 0.82             # item <- latent factor loading
CARELESS_RATE = 0.03       # share of random responders
YEASAY_SD = 0.25           # per-person agreement bias
CUTS = np.array([-1.0, -0.3, 0.3, 1.0])  # latent -> Likert 1..5


def derive_behaviours(z: dict[str, np.ndarray], rng: np.random.Generator, n: int) -> dict[str, np.ndarray]:
    O, C, E, A, S = (z[t] for t in TRAIT_ORDER)
    eps = lambda: rng.normal(0, BEHAVIOUR_NOISE_SD, n)  # noqa: E731
    return {
        "impulsivity": -0.50 * C + 0.20 * E - 0.15 * A + 0.10 * O + eps(),
        "procrastination": -0.60 * C - 0.10 * S + eps(),
        "active_coping": 0.40 * C + 0.30 * S + 0.25 * O + eps(),
        "avoidant_coping": -0.45 * S - 0.25 * E + eps(),
        "help_seeking": 0.40 * E + 0.35 * A + eps(),
    }


def generate(n: int, seed: int) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    arche_idx = rng.integers(0, len(ARCHETYPE_IDS), n)
    sampled = np.array(ARCHETYPE_IDS)[arche_idx]

    proto_mat = np.array([PROTOTYPES[a] for a in ARCHETYPE_IDS])  # (8, 5)
    # Traits = prototype + correlated person-level noise (real traits are mildly correlated).
    noise = rng.multivariate_normal(np.zeros(5), TRAIT_CORR * TRAIT_NOISE_SD**2, n)
    traits = proto_mat[arche_idx] + noise
    # LABEL = the profile whose prototype is closest to the person's TRUE traits. This is how the
    # app defines a profile, so labels are a function of the traits (not of a noisy draw) and the
    # only thing limiting accuracy is how well 3 items/scale can measure the traits.
    d2 = ((traits[:, None, :] - proto_mat[None]) ** 2).sum(axis=2)
    arche = np.array(ARCHETYPE_IDS)[d2.argmin(axis=1)]
    srt = np.sort(d2, axis=1)
    boundary_gap = np.round(np.sqrt(srt[:, 1]) - np.sqrt(srt[:, 0]), 4)  # distance margin to 2nd profile
    z = {t: traits[:, i] for i, t in enumerate(TRAIT_ORDER)}
    z.update(derive_behaviours(z, rng, n))

    # Standardise every latent so the loading means the same thing for all scales.
    for k in list(z):
        z[k] = (z[k] - z[k].mean()) / z[k].std()

    yea = rng.normal(0, YEASAY_SD, n)
    careless = rng.random(n) < CARELESS_RATE

    data: dict[str, np.ndarray] = {}
    for item_id in ITEM_IDS:
        item = LIKERT_BY_ID[item_id]
        sign = -1.0 if item["reverse"] else 1.0
        u = sign * LOADING * z[item["scale"]] + np.sqrt(1 - LOADING**2) * rng.normal(0, 1, n) + yea
        resp = 1 + np.searchsorted(CUTS, u)
        resp = np.where(careless, rng.integers(1, 6, n), resp)
        data[item_id] = resp.astype(np.int8)

    df = pd.DataFrame(
        {
            "respondent_id": [f"syn-{i:06d}" for i in range(n)],
            "archetype": arche,
            "archetype_sampled": sampled,
            "boundary_gap": boundary_gap,
            **{f"z_{k}": np.round(v, 4) for k, v in z.items()},
            **data,
            "careless": careless.astype(np.int8),
        }
    )
    # Deterministic split by hashed id so splits never change when n changes slightly
    def _split(rid: str) -> str:
        bucket = int(hashlib.sha256(rid.encode()).hexdigest(), 16) % 100
        return "train" if bucket < 70 else ("val" if bucket < 85 else "test")

    df["split"] = df["respondent_id"].map(_split)
    return df


def audit(df: pd.DataFrame, seed: int) -> dict:
    return {
        "generator": "generate_psychometric_dataset.py",
        "seed": seed,
        "rows": int(len(df)),
        "source": "synthetic (latent-trait simulation); contains no real user data",
        "archetype_counts": df["archetype"].value_counts().sort_index().to_dict(),
        "split_counts": df["split"].value_counts().to_dict(),
        "careless_responders": int(df["careless"].sum()),
        "item_mean": {i: round(float(df[i].mean()), 3) for i in ITEM_IDS},
        "scales": list(SCALE_IDS),
        "parameters": {
            "trait_noise_sd": TRAIT_NOISE_SD, "behaviour_noise_sd": BEHAVIOUR_NOISE_SD,
            "loading": LOADING, "careless_rate": CARELESS_RATE, "yea_saying_sd": YEASAY_SD,
            "likert_cuts": CUTS.tolist(),
        },
        "limitations": [
            "Distributions follow the generator, not real people.",
            "Archetype labels come from prototypes, not from clustering real respondents.",
            "Model metrics on this data measure pipeline correctness, not real-world validity.",
        ],
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=30000)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    df = generate(args.n, args.seed)
    csv_path = OUT_DIR / "synthetic_respondents.csv"
    df.to_csv(csv_path, index=False)
    (OUT_DIR / "dataset_audit.json").write_text(json.dumps(audit(df, args.seed), indent=2), encoding="utf-8")
    print(f"Wrote {len(df):,} synthetic respondents -> {csv_path}")
    print(df["archetype"].value_counts().to_string())


if __name__ == "__main__":
    main()

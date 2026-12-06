"""Download and SHA-256 verify trained MindMirror model weights from GitHub Releases."""

from __future__ import annotations

import argparse
import hashlib
import os
import sys
import urllib.request
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

ARTIFACTS: dict[str, dict[str, str]] = {
    "transformer": {
        "dest": "models/transformer/model.safetensors",
        "url": os.environ.get(
            "MINDMIRROR_TRANSFORMER_WEIGHTS_URL",
            "https://github.com/Shreya-Dahale/MindMirror-ML-Final-Submission/releases/download/v1.0.0-models/model.safetensors",
        ),
        "sha256": "eb88496709f1425ceccfe8e2f8fe9a75333b0a1018f23af3e3ead04076fb962b",
    },
    "baseline": {
        "dest": "models/baseline/baseline_pipeline.joblib",
        "url": os.environ.get(
            "MINDMIRROR_BASELINE_WEIGHTS_URL",
            "https://github.com/Shreya-Dahale/MindMirror-ML-Final-Submission/releases/download/v1.0.0-models/baseline_pipeline.joblib",
        ),
        "sha256": "0ca2bde016ab3a9e9b9b5691fb92973134ca8c87c8a32bf7f92474f4ad959a47",
    },
}


def compute_sha256(path: Path) -> str:
    """Compute SHA-256 hex digest of a file using 1 MB chunks."""
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_artifact(name: str, force: bool = False) -> Path:
    """Download and verify a single model weight artifact."""
    spec = ARTIFACTS[name]
    dest = PROJECT_ROOT / spec["dest"]
    expected_hash = spec["sha256"]
    dest.parent.mkdir(parents=True, exist_ok=True)

    if dest.exists() and not force:
        actual_hash = compute_sha256(dest)
        if actual_hash == expected_hash:
            print(f"[{name}] Already present and SHA-256 verified: {dest}")
            return dest
        print(f"[{name}] Checksum mismatch on existing file ({actual_hash}); re-downloading...")

    url = spec["url"]
    tmp_path = dest.with_suffix(dest.suffix + ".part")
    print(f"[{name}] Downloading from {url} ...")

    req = urllib.request.Request(url, headers={"User-Agent": "MindMirror-Model-Downloader/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp, tmp_path.open("wb") as out:
        total = int(resp.headers.get("Content-Length", "0") or 0)
        downloaded = 0
        next_report = 20 * 1024 * 1024
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
            downloaded += len(chunk)
            if total > 0 and downloaded >= next_report:
                pct = downloaded / total * 100.0
                print(f"[{name}]   {downloaded / (1024*1024):.1f} / {total / (1024*1024):.1f} MB ({pct:.0f}%)", flush=True)
                next_report += 20 * 1024 * 1024

    actual_hash = compute_sha256(tmp_path)
    if actual_hash != expected_hash:
        tmp_path.unlink(missing_ok=True)
        raise RuntimeError(
            f"[{name}] SHA-256 verification failed!\n"
            f"  Expected: {expected_hash}\n"
            f"  Got:      {actual_hash}"
        )

    tmp_path.replace(dest)
    size_mb = dest.stat().st_size / (1024 * 1024)
    print(f"[{name}] Verified ({size_mb:.2f} MB) -> {dest}")
    return dest


def main() -> int:
    parser = argparse.ArgumentParser(description="Download MindMirror trained model weights.")
    parser.add_argument(
        "--model",
        choices=["all", "transformer", "baseline"],
        default="all",
        help="Which model weights to download (default: all).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download even if local checksum matches.",
    )
    args = parser.parse_args()

    targets = ["transformer", "baseline"] if args.model == "all" else [args.model]
    for target in targets:
        download_artifact(target, force=args.force)
    return 0


if __name__ == "__main__":
    sys.exit(main())

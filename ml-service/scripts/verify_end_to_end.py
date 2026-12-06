"""Verify the MindMirror ML service end-to-end: model inference + live Uvicorn FastAPI HTTP server."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

import httpx

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


def wait_for_health(base_url: str, timeout_s: float = 45.0) -> dict:
    deadline = time.time() + timeout_s
    last_err = None
    while time.time() < deadline:
        try:
            resp = httpx.get(f"{base_url}/health", timeout=2.0)
            if resp.status_code == 200 and resp.json().get("modelLoaded"):
                return resp.json()
        except Exception as exc:
            last_err = exc
        time.sleep(0.5)
    raise RuntimeError(f"Server did not become healthy within {timeout_s}s: {last_err}")


def main() -> None:
    port = 8765
    base_url = f"http://127.0.0.1:{port}"
    service_key = "verify-e2e-secret-key"

    env = os.environ.copy()
    env["ML_SERVICE_KEY"] = service_key
    env["MODEL_TYPE"] = "transformer"

    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=str(PROJECT_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        health_data = wait_for_health(base_url)
        print("=== GET /health ===")
        print(json.dumps(health_data, indent=2))

        # Verify auth check on live HTTP server
        unauth = httpx.post(f"{base_url}/analyze", json={"dayText": "Hello."}, timeout=5.0)
        assert unauth.status_code == 401, f"Expected 401, got {unauth.status_code}"
        print(f"\nAuth check without X-Service-Key -> HTTP {unauth.status_code} (expected 401)")

        scenarios = {
            "train_journey_project_plan": {
                "dayText": (
                    "Today I woke up early in the morning to catch my train. "
                    "The journey was long and the station was crowded, which made me slightly nervous."
                ),
                "upsetText": "Someone had sat in my reserved seat and argued rudely with me.",
                "excitingText": (
                    "When we reached the destination it was evening, and the orange sunset looked breathtaking. "
                    "I felt so relieved and grateful to be there."
                ),
            },
            "negation_and_mixed_emotions": {
                "dayText": "I did not feel happy about the unexpected overtime, yet I stayed calm and finished my work.",
                "upsetText": "I was disappointed that my plans were cancelled.",
                "excitingText": "My sister surprised me with homemade dinner when I got home.",
            },
            "empty_all_prompts": {
                "dayText": "",
                "upsetText": "",
                "excitingText": "",
            },
        }

        headers = {"X-Service-Key": service_key}
        for name, payload in scenarios.items():
            resp = httpx.post(f"{base_url}/analyze", headers=headers, json=payload, timeout=15.0)
            assert resp.status_code == 200, f"{name} failed: {resp.status_code} {resp.text}"
            data = resp.json()
            print(f"\n=== POST /analyze ({name}) ===")
            if name == "train_journey_project_plan":
                print(json.dumps(data, indent=2))
            else:
                compact = {
                    "modelVersion": data["modelVersion"],
                    "status": data["status"],
                    "happinessIndex": data["happinessIndex"],
                    "tensionSignal": data["tensionSignal"],
                    "toneSplit": data["toneSplit"],
                    "detectedEmotions": data["detectedEmotions"],
                    "themes": data["themes"],
                    "sentenceCount": data["metadata"]["sentenceCount"],
                }
                print(json.dumps(compact, indent=2))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()

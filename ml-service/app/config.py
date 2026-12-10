"""Runtime configuration for the MindMirror ML service."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "MindMirror ML Service"
    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000

    ml_service_key: str = ""
    model_type: str = "transformer"
    transformer_model_dir: str = "models/transformer"
    baseline_model_dir: str = "models/baseline"
    max_sequence_length: int = 128
    psychometric_model_dir: str = "models/psychometric"

    max_text_length: int = 20000
    log_level: str = "INFO"

    def resolve_model_dir(self, model_type: str | None = None) -> Path:
        """Resolve absolute path to the selected model directory."""
        selected = (model_type or self.model_type).lower()
        rel = self.transformer_model_dir if selected == "transformer" else self.baseline_model_dir
        path = Path(rel)
        return path if path.is_absolute() else (PROJECT_ROOT / path)

    def resolve_psychometric_dir(self) -> Path:
        """Absolute path to the personality & behaviour profile model directory."""
        path = Path(self.psychometric_model_dir)
        return path if path.is_absolute() else (PROJECT_ROOT / path)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()

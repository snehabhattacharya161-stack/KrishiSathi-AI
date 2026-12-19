"""Application configuration loaded strictly from environment variables."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import List

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


class Settings:
    """Runtime settings for KrishiSathi AI backend."""

    def __init__(self) -> None:
        self.geniffy_api_key: str = (os.getenv("GENIFFY_API_KEY") or "").strip()
        self.gemini_api_key: str = (os.getenv("GEMINI_API_KEY") or "").strip()
        self.gemini_model: str = (os.getenv("GEMINI_MODEL") or "gemini-2.5-flash").strip()
        self.database_url: str = (
            os.getenv("DATABASE_URL") or f"sqlite:///{(BASE_DIR / 'krishisathi.db').as_posix()}"
        ).strip()
        self.app_secret_key: str = (
            os.getenv("APP_SECRET_KEY") or "dev-krishisathi-demo-secret"
        ).strip()
        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,https://localhost,capacitor://localhost,http://localhost",
        )
        self.cors_origins: List[str] = [
            o.strip() for o in raw_origins.split(",") if o.strip()
        ]
        self.cors_allow_all: bool = os.getenv("CORS_ALLOW_ALL", "true").strip().lower() in (
            "1",
            "true",
            "yes",
        )
        self.timezone: str = "Asia/Kolkata"

    @property
    def has_geniffy_key(self) -> bool:
        return bool(self.geniffy_api_key) and not self.geniffy_api_key.startswith("gnf_example")

    @property
    def has_gemini_key(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

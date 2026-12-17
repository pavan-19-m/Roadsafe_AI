"""Application configuration loaded from environment variables."""

import secrets
from functools import lru_cache
from typing import List
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_SECRET_PLACEHOLDERS = {
    "",
    "change-me-in-production-use-32-plus-char-random-secret",
    "replace-with-32-plus-char-random-secret",
    "secret",
    "changeme",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "RoadSafe AI"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Security & JWT (must be provided via environment in non-dev/test environments)
    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ALLOW_REGISTRATION: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"
    COOKIE_SECURE: bool = False

    # Database (PostgreSQL primary, SQLite fallback for local/CI without Docker)
    DATABASE_URL: str = "sqlite:///./data/roadsafe_v2.db"

    # Redis & Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"
    USE_CELERY_BROKER: bool = False

    # Object Storage (local or s3/minio)
    STORAGE_BACKEND: str = "local"
    LOCAL_STORAGE_DIR: str = "./storage_objects"
    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_ACCESS_KEY: str = ""
    S3_SECRET_KEY: str = ""
    S3_BUCKET_NAME: str = "roadsafe-artifacts"
    S3_REGION: str = "us-east-1"

    # Quotas & Limits
    MAX_DAMAGE_ARCHIVE_MB: int = 64
    MAX_UPLOAD_SIZE_MB: int = 50
    MAX_IMAGE_SIZE_MB: int = 10
    MAX_DATASET_ROWS: int = 250000
    MAX_IMAGE_PIXELS: int = 25_000_000
    MAX_CONCURRENT_TRAINING_JOBS: int = 2
    MAX_BATCH_PREDICTION_ROWS: int = 5000

    # Rate limits (requests per minute)
    RATE_LIMIT_AUTH_PER_MIN: int = 20
    RATE_LIMIT_UPLOAD_PER_MIN: int = 15
    RATE_LIMIT_TRAIN_PER_MIN: int = 10
    RATE_LIMIT_PREDICT_PER_MIN: int = 60
    RATE_LIMIT_DEFAULT_PER_MIN: int = 120

    # Monitoring
    SENTRY_DSN: str = ""
    LOG_LEVEL: str = "INFO"

    @model_validator(mode="after")
    def _validate_security_settings(self) -> "Settings":
        env = self.APP_ENV.strip().lower()
        self.APP_ENV = env
        if env in ("development", "test"):
            if not self.SECRET_KEY or self.SECRET_KEY in _INSECURE_SECRET_PLACEHOLDERS:
                # Ephemeral per-process secret for local dev/test when no .env secret is set
                self.SECRET_KEY = secrets.token_urlsafe(32)
            return self

        if self.SECRET_KEY in _INSECURE_SECRET_PLACEHOLDERS or len(self.SECRET_KEY) < 32:
            raise ValueError(
                "SECRET_KEY must be set via environment variable to a random >=32-character secret "
                f"when APP_ENV='{self.APP_ENV}'."
            )
        if self.DEBUG:
            raise ValueError(f"DEBUG must be False when APP_ENV='{self.APP_ENV}'.")
        if self.STORAGE_BACKEND.lower() == "s3":
            if not self.S3_ACCESS_KEY or not self.S3_SECRET_KEY or self.S3_ACCESS_KEY == "minioadmin" or self.S3_SECRET_KEY == "minioadmin":
                raise ValueError(
                    "S3_ACCESS_KEY and S3_SECRET_KEY must be set to non-default credentials "
                    f"when STORAGE_BACKEND='s3' and APP_ENV='{self.APP_ENV}'."
                )
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

from pathlib import Path
import secrets
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]

WEAK_SECRET_VALUES = {
    "",
    "changeme",
    "change-me",
    "secret",
    "default",
    "dev-secret",
    "test-secret",
    "password",
    "roadsos-secret",
}

_EPHEMERAL_DEV_SECRET: str | None = None


class Settings(BaseSettings):
    """Application configuration loaded cleanly from environment variables."""

    app_name: str = "RoadSOS Emergency Coordination API"
    app_version: str = "2.0.0"
    app_env: str = "development"
    database_url: str = f"sqlite:///{(BASE_DIR / 'roadsos.db').as_posix()}"
    osrm_base_url: str = "https://router.project-osrm.org"
    osrm_timeout_seconds: float = 5.0
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:4173,http://127.0.0.1:4173"
    )

    auth_secret_key: str | None = None
    auth_token_ttl_minutes: int = Field(default=30, ge=1, le=1440)
    auth_token_issuer: str = "roadsos-api"
    auth_token_audience: str = "roadsos-operator-ui"
    auth_jwt_algorithm: str = "HS256"
    login_rate_limit_max_attempts: int = Field(default=5, ge=1, le=100)
    login_rate_limit_window_seconds: int = Field(default=900, ge=1, le=86400)
    login_ip_rate_limit_max_attempts: int = Field(default=20, ge=1, le=1000)
    login_ip_rate_limit_window_seconds: int = Field(default=900, ge=1, le=86400)
    enable_demo_reset: bool = False

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production"


def validate_secret_strength(raw_secret: str | None, *, is_production: bool) -> str | None:
    if raw_secret is None:
        if is_production:
            raise ValueError(
                "AUTH_SECRET_KEY is required when APP_ENV=production. No fallback secret is permitted."
            )
        return None

    cleaned = raw_secret.strip()
    if not cleaned:
        if is_production:
            raise ValueError(
                "AUTH_SECRET_KEY cannot be blank when APP_ENV=production."
            )
        return None

    lowered = cleaned.lower()
    if lowered in WEAK_SECRET_VALUES or lowered.startswith("replace-with"):
        raise ValueError(
            "AUTH_SECRET_KEY uses a weak or placeholder value. Supply a cryptographically random secret."
        )

    if len(cleaned) < 32:
        raise ValueError(
            "AUTH_SECRET_KEY is too weak/malformed: minimum length is 32 characters."
        )

    return cleaned


def resolve_signing_secret(target_settings: Settings | None = None) -> str:
    """
    Resolve the active JWT HMAC signing secret.
    - Production strictly rejects missing, blank, short (<32), or placeholder secrets.
    - Non-production uses validated AUTH_SECRET_KEY if set, else an ephemeral per-process CSPRNG key.
    """
    global _EPHEMERAL_DEV_SECRET
    cfg = target_settings or settings
    validated = validate_secret_strength(cfg.auth_secret_key, is_production=cfg.is_production)
    if validated is not None:
        return validated

    if _EPHEMERAL_DEV_SECRET is None:
        _EPHEMERAL_DEV_SECRET = secrets.token_urlsafe(48)
    return _EPHEMERAL_DEV_SECRET


settings = Settings()

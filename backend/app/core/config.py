import json
import os
from typing import Optional
from urllib.parse import quote_plus
from pydantic import ConfigDict
from pydantic_settings import BaseSettings

_INSECURE_SECRET_DEFAULTS = {
    "",
    "change-me-in-production-via-env",
    "dev_secret_key_change_me_in_prod",
}


class Settings(BaseSettings):
    PROJECT_NAME: str = "codeVstudio CRM"
    API_V1_STR: str = "/api/v1"

    DATABASE_URL: Optional[str] = None
    MIGRATION_DATABASE_URL: Optional[str] = None
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "codevstudio"
    POSTGRES_PORT: str = "5432"

    SECRET_KEY: str = "change-me-in-production-via-env"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    ENVIRONMENT: str = "local"
    CORS_ORIGINS: Optional[str] = None
    BACKEND_CORS_ORIGINS: list[str] | str = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:3000",
    ]

    # Optional pluggable LLM config (falls back to rule-based AI when empty)
    LLM_PROVIDER: str = "rule_based"
    LLM_API_KEY: Optional[str] = None
    LLM_MODEL: str = "gpt-4o-mini"

    # Optional email/discovery/storage keys
    SUPABASE_URL: Optional[str] = None
    SUPABASE_SECRET_KEY: Optional[str] = None
    SUPABASE_SERVICE_ROLE_KEY: Optional[str] = None
    STORAGE_BUCKET: str = "crm-files"
    EMAIL_API_KEY: Optional[str] = None
    EMAIL_FROM: Optional[str] = None
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 465
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_NAME: str = "codeVstudio"
    SMTP_USE_SSL: bool = True
    GITHUB_TOKEN: Optional[str] = None
    GITHUB_ORG: str = "codeVstudio"
    NEXTCLOUD_WEBDAV_URL: Optional[str] = None
    NEXTCLOUD_USERNAME: Optional[str] = None
    NEXTCLOUD_APP_PASSWORD: Optional[str] = None
    NEXTCLOUD_CRM_FOLDER: str = "CRM_Files"
    AI_API_KEY: Optional[str] = None
    ACQUISITION_DISCOVERY_API_KEY: Optional[str] = None
    ACQUISITION_DISCOVERY_CX: Optional[str] = None
    ACQUISITION_AI_API_KEY: Optional[str] = None
    ACQUISITION_EMAIL_API_KEY: Optional[str] = None

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST and self.SMTP_USER and self.SMTP_PASSWORD)

    @property
    def nextcloud_configured(self) -> bool:
        return bool(
            self.NEXTCLOUD_WEBDAV_URL
            and self.NEXTCLOUD_WEBDAV_URL.strip()
            and self.NEXTCLOUD_USERNAME
            and self.NEXTCLOUD_USERNAME.strip()
            and self.NEXTCLOUD_APP_PASSWORD
            and self.NEXTCLOUD_APP_PASSWORD.strip()
        )

    @property
    def is_production(self) -> bool:
        return (
            self.ENVIRONMENT.strip().lower() in {"production", "prod"}
            or bool(os.getenv("VERCEL"))
            or bool(os.getenv("RENDER"))
            or bool(os.getenv("RAILWAY_ENVIRONMENT"))
        )

    @property
    def cors_origins_list(self) -> list[str]:
        raw = self.CORS_ORIGINS if self.CORS_ORIGINS is not None else self.BACKEND_CORS_ORIGINS
        items: list[str] = []
        if isinstance(raw, list):
            items = [str(o) for o in raw if o]
        else:
            s = raw.strip()
            if not s:
                return []
            if s.startswith("["):
                try:
                    parsed = json.loads(s)
                    if isinstance(parsed, list):
                        items = [str(o) for o in parsed if o]
                except json.JSONDecodeError:
                    items = s.split(",")
            else:
                items = s.split(",")
        normalized: list[str] = []
        for item in items:
            origin = item.strip().rstrip("/")
            if origin and origin not in normalized:
                normalized.append(origin)
        return normalized

    @property
    def supabase_secret(self) -> Optional[str]:
        return self.SUPABASE_SECRET_KEY or self.SUPABASE_SERVICE_ROLE_KEY

    @staticmethod
    def _normalize_pg_uri(raw_uri: str, *, prefer_psycopg3: bool) -> str:
        uri = raw_uri.strip()
        if uri.startswith("postgres://"):
            driver = "postgresql+psycopg://" if prefer_psycopg3 else "postgresql+psycopg2://"
            uri = driver + uri[len("postgres://") :]
        elif uri.startswith("postgresql://"):
            driver = "postgresql+psycopg://" if prefer_psycopg3 else "postgresql+psycopg2://"
            uri = driver + uri[len("postgresql://") :]
        elif uri.startswith("postgresql+asyncpg://"):
            driver = "postgresql+psycopg://" if prefer_psycopg3 else "postgresql+psycopg2://"
            uri = driver + uri[len("postgresql+asyncpg://") :]

        if uri.startswith(("postgresql+psycopg://", "postgresql+psycopg2://")):
            is_local_pg = "@localhost" in uri or "@127.0.0.1" in uri
            if not is_local_pg and "sslmode=" not in uri:
                sep = "&" if "?" in uri else "?"
                uri = f"{uri}{sep}sslmode=require"
        return uri

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        if self.DATABASE_URL:
            raw = self.DATABASE_URL.strip()
            is_local_raw = "@localhost" in raw or "@127.0.0.1" in raw or raw.startswith("sqlite")
            return self._normalize_pg_uri(raw, prefer_psycopg3=(self.is_production or not is_local_raw))

        encoded_password = quote_plus(self.POSTGRES_PASSWORD)
        is_local_pg = self.POSTGRES_SERVER in {"localhost", "127.0.0.1"}
        ssl_q = "" if is_local_pg else "?sslmode=require"
        driver = "postgresql+psycopg2" if is_local_pg and not self.is_production else "postgresql+psycopg"
        return (
            f"{driver}://{self.POSTGRES_USER}:{encoded_password}"
            f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}{ssl_q}"
        )

    @property
    def MIGRATION_DATABASE_URI(self) -> str:
        if self.MIGRATION_DATABASE_URL and self.MIGRATION_DATABASE_URL.strip():
            raw = self.MIGRATION_DATABASE_URL.strip()
            is_local_raw = "@localhost" in raw or "@127.0.0.1" in raw or raw.startswith("sqlite")
            return self._normalize_pg_uri(raw, prefer_psycopg3=(self.is_production or not is_local_raw))
        return self.SQLALCHEMY_DATABASE_URI

    def validate_startup(self) -> None:
        if not self.is_production:
            return

        missing: list[str] = []
        if not self.DATABASE_URL or not self.DATABASE_URL.strip():
            missing.append("DATABASE_URL (must be a PostgreSQL connection string)")
        elif self.SQLALCHEMY_DATABASE_URI.startswith("sqlite"):
            raise RuntimeError(
                "Invalid production configuration: SQLite is disabled in production. "
                "Set DATABASE_URL to a PostgreSQL URI (e.g. postgresql://...?sslmode=require)."
            )

        if self.SECRET_KEY.strip() in _INSECURE_SECRET_DEFAULTS or len(self.SECRET_KEY.strip()) < 16:
            missing.append("SECRET_KEY (must be set to a strong >=16-char secret in production)")

        origins = self.cors_origins_list
        if not origins or "*" in origins:
            missing.append(
                "CORS_ORIGINS (or BACKEND_CORS_ORIGINS, e.g. https://crm-peach-phi.vercel.app)"
            )

        if missing:
            raise RuntimeError(
                "Missing or invalid required production environment variables: "
                + "; ".join(missing)
            )

    model_config = ConfigDict(case_sensitive=True, env_file=".env", extra="ignore")


settings = Settings()

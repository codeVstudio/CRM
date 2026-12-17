import pytest
from app.core.config import Settings, settings


def test_health_check(client):
    for path in ["/health", f"{settings.API_V1_STR}/health", f"{settings.API_V1_STR}/sys/health"]:
        response = client.get(path)
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "database": "connected"}


def test_production_env_validation_and_postgres_ssl():
    # Rejects SQLite in production
    with pytest.raises(RuntimeError, match="SQLite is disabled in production"):
        Settings(
            ENVIRONMENT="production",
            DATABASE_URL="sqlite:///./local.db",
            SECRET_KEY="a-very-strong-random-secret-key",
            CORS_ORIGINS="https://crm-peach-phi.vercel.app",
        ).validate_startup()

    # Rejects default SECRET_KEY and missing CORS in production
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        Settings(
            ENVIRONMENT="production",
            DATABASE_URL="postgres://u:p@db.neon.tech:5432/app",
            SECRET_KEY="change-me-in-production-via-env",
            CORS_ORIGINS="",
        ).validate_startup()

    # Normalizes postgres:// -> postgresql+psycopg2:// and appends sslmode=require
    prod = Settings(
        ENVIRONMENT="production",
        DATABASE_URL="postgres://u:p@ep-cool.aws.neon.tech:5432/crm",
        SECRET_KEY="super-strong-production-secret-key",
        CORS_ORIGINS="https://crm-peach-phi.vercel.app",
    )
    prod.validate_startup()
    assert prod.SQLALCHEMY_DATABASE_URI == "postgresql+psycopg2://u:p@ep-cool.aws.neon.tech:5432/crm?sslmode=require"

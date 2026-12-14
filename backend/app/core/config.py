import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "CodeVStudio Portal"
    API_V1_STR: str = "/api/v1"
    
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "codevstudio"
    POSTGRES_PORT: str = "5432"
    
    ENVIRONMENT: str = "local"
    BACKEND_CORS_ORIGINS: list[str] | str = ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"]
    
    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        import urllib.parse
        encoded_password = urllib.parse.quote_plus(self.POSTGRES_PASSWORD)
        return f"postgresql+psycopg2://{self.POSTGRES_USER}:{encoded_password}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}?sslmode=require"

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()

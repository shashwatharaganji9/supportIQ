"""Purpose: Loads and validates environment settings including database URL, JWT secret, and API origin.

Called by: Imported by database, migration, and FastAPI startup modules.
"""
import os
from pathlib import Path

from dotenv import load_dotenv
from pydantic import BaseModel, Field, SecretStr

BACKEND_DIRECTORY = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIRECTORY / ".env")


class Settings(BaseModel):
    database_url: str = Field(min_length=1)
    jwt_secret: SecretStr
    web_origin: str = "http://localhost:4200"
    port: int = 8000
    app_env: str = "production"


settings = Settings(
    database_url=os.getenv("DATABASE_URL", ""),
    jwt_secret=SecretStr(os.getenv("JWT_SECRET", "development-only-change-this-secret")),
    web_origin=os.getenv("WEB_ORIGIN", "http://localhost:4200"),
    port=int(os.getenv("FASTAPI_PORT", "8000")),
    app_env=os.getenv("APP_ENV", "production").strip().lower(),
)

"""Purpose: Provides the python -m app entry point that starts FastAPI with Uvicorn.

Called by: Executed when a developer runs python -m app from backend.
"""
import uvicorn

from app.core.config import settings


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=settings.port,
        reload=True,
    )

"""Purpose: Implements a FastAPI health endpoint that checks PostgreSQL availability.

Called by: Mounted by backend/app/main.py.
"""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_session
from app.schemas import HealthResponse

router = APIRouter(tags=["system"])


# Does: Runs a minimal database query and returns database/service health. Called by GET /api/health.
@router.get("/api/health", response_model=HealthResponse)
def health(session: Session = Depends(get_session)) -> HealthResponse:
    session.execute(text("SELECT 1"))
    return HealthResponse(ok=True, service="supportiq-fastapi", database="connected")

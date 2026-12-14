"""Purpose: Defines Pydantic response schemas used by FastAPI.

Called by: Imported by FastAPI endpoints to validate and document response shapes.
"""
from pydantic import BaseModel


class HealthResponse(BaseModel):
    ok: bool
    service: str
    database: str


class ServiceInfo(BaseModel):
    name: str
    api_docs: str

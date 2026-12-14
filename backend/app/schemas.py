from pydantic import BaseModel


class HealthResponse(BaseModel):
    ok: bool
    service: str
    database: str


class ServiceInfo(BaseModel):
    name: str
    api_docs: str

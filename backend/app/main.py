"""Purpose: Creates FastAPI, applies migrations at startup, logs HTTP requests, and mounts health routes.

Called by: Started by backend/app/__main__.py or an ASGI server.
"""
import asyncio
import logging
import time
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers.health import router as health_router
from app.routers.tickets import router as tickets_router
from app.schemas import ServiceInfo

logger = logging.getLogger("supportiq.api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


# Does: Runs database migrations before the FastAPI service accepts requests. Called by FastAPI's lifespan manager.
@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    from app.migrate import run_migrations

    logger.info("Starting SupportIQ FastAPI service; checking database migrations")
    await asyncio.to_thread(run_migrations)
    logger.info("SupportIQ FastAPI service is ready")
    yield


app = FastAPI(
    title="SupportIQ API",
    version="1.0.0",
    description="SupportIQ API foundation for role-based organizational management.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.web_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health_router)
app.include_router(tickets_router)


# Does: Measures and logs each request and logs unexpected errors. Registered as HTTP middleware for every request.
@app.middleware("http")
async def log_requests(request, call_next):
    started_at = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception("[http] %s %s failed", request.method, request.url.path)
        raise
    elapsed_ms = (time.perf_counter() - started_at) * 1000
    logger.info("[http] %s %s %s %.1fms", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


# Does: Returns service metadata for GET /. Called by that FastAPI route.
@app.get("/", response_model=ServiceInfo, tags=["system"])
def service_info() -> ServiceInfo:
    return ServiceInfo(name="SupportIQ FastAPI", api_docs="/docs")

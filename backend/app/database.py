"""Purpose: Creates the SQLAlchemy engine, session factory, declarative base, and request-scoped DB session.

Called by: Imported by ORM models, routers, migrations, and the workbook seeder.
"""
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


# Does: Converts common PostgreSQL URL prefixes to the psycopg SQLAlchemy driver format. Used to construct the engine.
def sqlalchemy_url(database_url: str) -> str:
    if database_url.startswith("postgres://"):
        return database_url.replace("postgres://", "postgresql+psycopg://", 1)
    if database_url.startswith("postgresql://"):
        return database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return database_url


engine = create_engine(sqlalchemy_url(settings.database_url), pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


# Does: Opens a SQLAlchemy session for a request and closes it afterward. Used as a FastAPI dependency.
def get_session() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()

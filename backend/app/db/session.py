"""Database engine and session management."""

import logging
import os
from typing import Generator
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, Session
from ..core.config import get_settings

logger = logging.getLogger(__name__)
ACTIVE_MODEL_INDEX_NAME = "uq_models_active_per_type"


def _build_engine():
    settings = get_settings()
    url = settings.DATABASE_URL
    connect_args = {}
    kwargs = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        db_path = url.replace("sqlite:///", "")
        if db_path and db_path != ":memory:":
            os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
        connect_args = {"check_same_thread": False, "timeout": 15.0}
    else:
        kwargs["pool_size"] = 10
        kwargs["max_overflow"] = 20

    eng = create_engine(url, connect_args=connect_args, **kwargs)
    if url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_conn, _):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=5000")
            cursor.close()
    return eng


def ensure_active_model_unique_index(eng) -> bool:
    """Create the partial unique index enforcing <=1 ACTIVE model per model_type.

    Returns True if the index exists or was created, False if pre-existing
    duplicate ACTIVE rows prevented safe automatic index creation.
    """
    dialect = eng.dialect.name
    if dialect not in ("sqlite", "postgresql"):
        return False
    with eng.begin() as conn:
        duplicates = conn.execute(
            text(
                "SELECT model_type, COUNT(*) AS cnt "
                "FROM models WHERE status = 'ACTIVE' "
                "GROUP BY model_type HAVING COUNT(*) > 1"
            )
        ).fetchall()
        if duplicates:
            summary = ", ".join(f"{row[0]} ({row[1]} active)" for row in duplicates)
            logger.warning(
                "Deferred creating %s because pre-existing duplicate ACTIVE models exist: %s",
                ACTIVE_MODEL_INDEX_NAME,
                summary,
            )
            return False
        conn.execute(
            text(
                f"CREATE UNIQUE INDEX IF NOT EXISTS {ACTIVE_MODEL_INDEX_NAME} "
                "ON models (model_type) WHERE status = 'ACTIVE'"
            )
        )
    return True


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def rebind_engine():
    """Clear cached settings/storage and rebind engine & SessionLocal to current env."""
    global engine
    from ..storage.factory import get_storage

    get_settings.cache_clear()
    get_storage.cache_clear()
    if engine is not None:
        engine.dispose()
    engine = _build_engine()
    SessionLocal.configure(bind=engine)
    return engine


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

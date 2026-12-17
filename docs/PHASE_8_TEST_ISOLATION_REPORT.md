# Phase 8 Test Isolation Report — RoadSafe-AI-Next

## 1. Root Cause Analysis
When `tests/test_v2_backend.py`, `tests/test_report_studio.py`, and `tests/test_phase5_integration.py` were executed in a single `pytest` process:
- `backend/app/core/config.py` (`get_settings()`) and `backend/app/storage/factory.py` (`get_storage()`) used `@lru_cache`.
- `backend/app/db/session.py` created `engine` and `SessionLocal` once at module import time.
- `backend/app/main.py` imported `engine` by value (`from .db.session import SessionLocal, engine`).
- Because pytest imports all test modules during collection before executing tests, `test_v2_backend.py`'s `os.environ["DATABASE_URL"]` won at import time, causing `test_phase5_integration.py` to execute against an empty temp DB instead of its `_DB_COPY` of `roadsafe_v2.db`.

## 2. Minimal Safe Fix Implemented
- **`backend/app/db/session.py`:** Added `rebind_engine()`, which clears `get_settings.cache_clear()` and `get_storage.cache_clear()`, disposes the prior SQLAlchemy `engine`, rebuilds `engine` from current environment variables, and calls `SessionLocal.configure(bind=engine)`.
- **`backend/app/main.py`:** Updated `lifespan` to reference `db_session.engine` instead of a stale by-value import.
- **`tests/test_v2_backend.py`, `tests/test_report_studio.py`, `tests/test_phase5_integration.py`:** Added module-scoped `autouse=True` fixtures (`_isolate_v2_runtime`, `_isolate_report_studio_runtime`, `_isolate_phase5_runtime`) that bind each suite's disposable `DATABASE_URL` and `LOCAL_STORAGE_DIR` and invoke `rebind_engine()`.

## 3. Verification
- **Combined single-process execution (`pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py -v`):** **VERIFIED** — **17 passed** in 125.60s (0 failures, 0 skipped).
- **Standalone execution:** **VERIFIED** — `test_phase5_integration.py` (4/4), `test_v2_backend.py` + `test_report_studio.py` (13/13), and `test_upgrade.py` with `ROADSAFE_UPGRADE_TEST=1` on a disposable copy (4/4 in 28.22s).

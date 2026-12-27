# RoadSafe AI Next — Phase 14: Database-Level Model Activation Safety Report

- **Repository:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Branch:** `feat/phase-12-technical-completion`
- **Previous Commit:** `fda7a8767c5d523e694b05fbf32735f0810fa3b2`
- **Scope:** Eliminate cross-process model activation race conditions using database-level uniqueness constraints, write-locked atomic transactions, and multi-process verification on disposable databases.

---

## 1. Root Cause & Pre-Existing Data Findings

1. **Cross-Process Serialization Gap:** Previously, `backend/app/api/v1/models.py` relied solely on an in-process `threading.Lock()` (`_status_lock`) and committed the `ModelRecord.status` update before calling `log_audit_event(...)` (a second `db.commit()`). Across separate OS worker processes, concurrent requests could race and leave multiple `ACTIVE` rows for the same `model_type` or partial commits without audit records.
2. **Pre-Existing Duplicate Active States in `data/roadsafe_v2.db` (Preserved Untouched):**
   Read-only inspection of `data/roadsafe_v2.db` found two model families that already contain two `ACTIVE` versions:
   - `gradient_boosting`: **v1** (`9b2c8072-c972-44af-a1cd-8e5ca380fcdc`) and **v2** (`ac4d5a40-2dbb-4a8e-a64b-1423cd25a7d8`) are both `ACTIVE`.
   - `standalone_kan`: **v1** (`aa64f862-db01-4488-adf3-884ec687c411`) and **v2** (`be095fc8-b3d2-4135-8a77-3b564810aff7`) are both `ACTIVE`.

   **Safety Action Taken:** Per Phase 14 rules, `data/roadsafe_v2.db` was **not** modified and `alembic upgrade head` was **not** applied to it, because creating a unique partial index (`WHERE status = 'ACTIVE'`) on `data/roadsafe_v2.db` requires first deactivating the duplicate `v1` rows (an active-state change requiring explicit administrator approval).

---

## 2. Changes Implemented

| File | Purpose |
| :--- | :--- |
| `backend/alembic/versions/0002_model_active_unique_index.py` | Adds partial unique index `uq_models_active_per_type` on `models (model_type) WHERE status = 'ACTIVE'` (SQLite & PostgreSQL). `upgrade()` performs a pre-flight duplicate check and raises `RuntimeError` rather than silently altering existing active states. |
| `backend/app/db/session.py` | Configures SQLite `PRAGMA busy_timeout=5000` + `timeout=15.0` and adds `ensure_active_model_unique_index(eng)` to create `uq_models_active_per_type` on clean/new SQLite & PostgreSQL databases (logging a warning without crashing if pre-existing duplicates exist). |
| `backend/app/main.py` | Calls `db_session.ensure_active_model_unique_index(db_session.engine)` during `lifespan` startup after `Base.metadata.create_all(...)`. |
| `backend/app/services/audit_service.py` | Adds `commit: bool = True` to `log_audit_event(...)` so callers can include audit entries inside an atomic transaction. |
| `backend/app/api/v1/models.py` | Adds `_begin_locked_model_tx(db, model_id)` (`BEGIN IMMEDIATE` on SQLite; `.with_for_update()` on PostgreSQL), executes deactivation + activation/rollback + `log_audit_event(..., commit=False)` in a single `db.commit()`, and rolls back cleanly with HTTP `409 Conflict` on `IntegrityError` or `OperationalError`. |
| `backend/app/services/image_service.py` | Updates `train_and_register_cnn` and `train_and_register_accident_cnn` to deactivate prior `ACTIVE` rows of the same `model_type` before inserting a new `ACTIVE` row, and makes `register_bundled_road_model` idempotent across concurrent process startups (`storage.exists` + `IntegrityError` rollback). |
| `tests/test_phase14_concurrency.py` | Adds disposable-DB tests for partial unique index enforcement, Alembic `0002` upgrade/downgrade + duplicate guard + PostgreSQL DDL compilation, multi-process (`spawn`) concurrent activation, atomic rollback/failed-audit recovery, and prediction resolution. |
| `README.md` | Documents migration `0002_model_active_unique_index` and database-enforced concurrency protection. |

---

## 3. Verification Results (Disposable Databases Only)

| Check | Result | Notes |
| :--- | :--- | :--- |
| `pytest tests/test_phase14_concurrency.py -v` | **4/4 PASSED** (`48.20s`) | Verified DB-level `IntegrityError` on duplicate `ACTIVE` insert, Alembic `0002` upgrade/downgrade + duplicate guard + PostgreSQL DDL compilation, 3-process `spawn` concurrent activation via `TestClient`, atomic rollback on simulated audit failure, and `POST /api/v1/predictions` resolving the active model. |
| Full Backend Regression Suite (`test_v2_backend.py`, `test_report_studio.py`, `test_phase5_integration.py`, `test_phase14_concurrency.py`) | **24/24 PASSED** (`130.41s`) | Zero failures, zero skipped assertions. |
| Live PostgreSQL Server Execution | **NOT TESTED** | PostgreSQL DDL (`CREATE UNIQUE INDEX uq_models_active_per_type ON models (model_type) WHERE status = 'ACTIVE'`) compiled and verified via `sqlalchemy.dialects.postgresql`; no live PostgreSQL instance is running on this Windows host. |

---

## 4. Migration Risk & Next Steps for `data/roadsafe_v2.db`

Before running `alembic upgrade head` against `data/roadsafe_v2.db`:
1. An administrator must decide which duplicate active versions to deactivate in `data/roadsafe_v2.db` (currently `gradient_boosting` v1 & v2 and `standalone_kan` v1 & v2 are both `ACTIVE`; via the Model Registry UI or explicit admin action, activating v2 will deactivate v1).
2. Once each `model_type` has at most one `ACTIVE` row, running `alembic upgrade head` (or restarting the server) will create `uq_models_active_per_type` cleanly.

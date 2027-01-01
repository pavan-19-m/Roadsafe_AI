# RoadSafe AI Next — Backend Regression Fix Report

- **Project:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Python Environment:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next\.venv\Scripts\python.exe` (`Python 3.14.7`)
- **Branch / Latest Commit:** `feat/phase-12-technical-completion` / `42aefba6770bfa346905b75daa378f82d4b7e0b3` (uncommitted working changes only)

---

## 1. Exact Root Causes of Failures

1. **`tests/test_phase5_integration.py` (7 setup errors in `_isolate_phase5_runtime`):**
   - The module-level fixture copies `data/roadsafe_v2.db` to a temporary path `_DB_COPY`, then runs:
     - `UPDATE models SET status='ACTIVE' WHERE model_type=mtype AND version=2`
     - `UPDATE models SET status='INACTIVE' WHERE model_type=mtype AND version>2`
   - Because Phase 16 legitimately migrated `data/roadsafe_v2.db` to Alembic revision `0002_model_active_unique_index` (enforcing `uq_models_active_per_type`) and `logistic_regression` has `version=3` as `ACTIVE`, activating `version=2` *before* deactivating `version=3` raised `sqlalchemy.exc.IntegrityError: UNIQUE constraint failed: models.model_type`.
2. **`tests/test_phase15_migration_readiness.py` (1 failure in `test_disposable_copy_of_existing_db_migration_readiness`):**
   - The test copied `data/roadsafe_v2.db` expecting it to still be at pre-Phase-16 revision `0001_baseline` with duplicate `ACTIVE` versions (`gradient_boosting` v1/v2, `standalone_kan` v1/v2).
   - After Phase 16 migrated `data/roadsafe_v2.db` to `0002_model_active_unique_index` and resolved duplicates, `command.upgrade(cfg, "0002_model_active_unique_index")` on a copy of `data/roadsafe_v2.db` became a no-op and did not raise `RuntimeError`.

---

## 2. Files Changed & Test Isolation Strategy

- **`tests/test_phase5_integration.py`:**
  - Updated `_isolate_phase5_runtime` on the disposable `_DB_COPY` to deactivate non-v2 rows (`ModelRecord.version != 2`) *before* activating `version == 2`, satisfying `uq_models_active_per_type` without touching `data/roadsafe_v2.db` or weakening any test assertions.
- **`tests/test_phase15_migration_readiness.py`:**
  - Replaced dependency on `data/roadsafe_v2.db` with an explicit disposable pre-migration SQLite database at `0001_baseline` inside `tmp_path`, seeded with duplicate `ACTIVE` `gradient_boosting` (v1 & v2) and `standalone_kan` (v1 & v2) records plus valid `joblib` artifacts.
  - Preserved all verification steps: blocked `0002` upgrade (`RuntimeError`), explicit admin deactivation, `0002` upgrade, `uq_models_active_per_type` `IntegrityError` enforcement, 2-process `spawn` concurrent activation, rollback, and `AuditLog` verification.

---

## 3. Before / After Test Results

| Suite (`RoadSafe-AI-Next\.venv`) | Before | After |
| :--- | :--- | :--- |
| `tests/test_v2_backend.py` | 11 passed | **11 passed** |
| `tests/test_report_studio.py` | 2 passed | **2 passed** |
| `tests/test_phase14_concurrency.py` | 4 passed | **4 passed** |
| `tests/test_phase5_integration.py` | 7 setup errors (`IntegrityError`) | **7 passed** |
| `tests/test_phase15_migration_readiness.py` | 1 failed (`DID NOT RAISE RuntimeError`) | **1 passed** |
| **Total** | **17 passed, 1 failed, 7 errors** | **25 passed, 0 failed, 0 errors** (`144.49s`) |

*(Frontend files were not modified; prior frontend verification remains: `npm run lint` 0 errors, `npm test` 11/11 passed, `npm run build` passed.)*

---

## 4. Production Database Before / After Verification (`data/roadsafe_v2.db`, Read-Only)

| Check | Before | After |
| :--- | :--- | :--- |
| Alembic Revision | `0002_model_active_unique_index` | `0002_model_active_unique_index` |
| `PRAGMA integrity_check` | `ok` | `ok` |
| Total `models` Rows | `19` | `19` |
| Active Models | `accident_scene_cnn` v1, `gradient_boosting` v2, `haka` v2, `logistic_regression` v3, `road_hazard_cnn` v1, `standalone_kan` v2, `vehicle_damage_resnet18` v2 | **Identical (unchanged)** |

---

## 5. Remaining Limitations

- All changes remain uncommitted in the working tree as requested (`Do not commit, push, deploy, or clean up any folders`).
- `tests/test_upgrade.py` (opt-in upgrade suite requiring `ROADSAFE_UPGRADE_TEST=1`) was not re-run in this pass; Docker/PostgreSQL/Redis/MinIO/Celery remain unverified on this Windows host.

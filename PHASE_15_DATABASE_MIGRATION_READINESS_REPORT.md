# RoadSafe AI Next — Phase 15: Existing Database Migration Readiness Report

- **Repository:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Branch:** `feat/phase-12-technical-completion`
- **Baseline Commit:** `95a24b7c1a608c9207a04ae7a9c59f675d87bed8`
- **Target Database Audited (Read-Only):** `data/roadsafe_v2.db` (completely unmodified)
- **Current Alembic Revision in `data/roadsafe_v2.db`:** `0001_baseline`

---

## 1. Read-Only Audit of All Model Families in `data/roadsafe_v2.db`

Total registered `ModelRecord` rows: **19** across **9** `model_type` families.

| `model_type` | Active Count | Active Versions | Inactive Versions | Duplicate Active? |
| :--- | :---: | :--- | :--- | :---: |
| `accident_scene_cnn` | 1 | v1 (`acc=0.84`, `macro_f1=0.8377`) | — | No |
| `gradient_boosting` | **2** | **v1** (`9b2c8072...`, `acc=0.3513`, `macro_f1=0.3215`), **v2** (`ac4d5a40...`, `acc=0.3513`, `macro_f1=0.3215`) | v3 (`acc=0.1333`, `macro_f1=0.1325`) | **YES** |
| `haka` | 1 | v2 (`acc=0.5417`, `macro_f1=0.2586`) | v1, v3, v4 | No |
| `logistic_regression` | 1 | v3 (`acc=0.2444`, `macro_f1=0.2384`) | v1, v2 | No |
| `majority` | 0 | — | v1 | No |
| `random_forest` | 0 | — | v1 | No |
| `road_hazard_cnn` | 1 | v1 (`Road Hazard CNN (Bundled Legacy)`) | — | No |
| `standalone_kan` | **2** | **v1** (`aa64f862...`, `acc=0.5503`, `macro_f1=0.2374`), **v2** (`be095fc8...`, `acc=0.5513`, `macro_f1=0.2384`) | v3 (`acc=0.3667`, `macro_f1=0.3599`) | **YES** |
| `vehicle_damage_resnet18` | 1 | v2 (`acc=0.3333`, `macro_f1=0.1667`) | v1 (`acc=0.6734`, `macro_f1=0.6736`) | No |

**Conclusion:** No other model family has duplicate active versions besides `gradient_boosting` (v1, v2) and `standalone_kan` (v1, v2). Neither version was automatically selected or modified.

---

## 2. Model Registry UI Verification

Verified in `frontend/src/pages/ModelsPage.tsx` and via Playwright against a disposable copy of `data/roadsafe_v2.db`:
- **Visibility & Comparison:** All versions (including both `ACTIVE` `Gradient Boosting` rows and both `ACTIVE` `Standalone KAN` rows) render with accuracy, macro-F1, weighted-F1, test sample count, dataset provenance, evaluation details, and `Verify Compatibility` artifact checks.
- **Explicit Deactivation Guard:** `canDeactivate` checks `activeCountForType <= 1` for core required types. Because `activeCountForType == 2` for both `Gradient Boosting` and `Standalone KAN`, `Deactivate` is enabled on both active versions.
- **Confirmation & Consequences:** Clicking `Deactivate` opens `ConfirmDialog` (`Confirm Deactivation`) stating `"This will mark this version INACTIVE."` alongside any model warnings before executing.
- **Audit Trail:** Every status change writes a `MODEL_STATUS_CHANGE` entry to `AuditLog`, viewable via the row's `History` button.

---

## 3. Migration Readiness & Rollback Behaviour

- **Duplicate Detection & Safe Refusal:** `backend/alembic/versions/0002_model_active_unique_index.py` (`upgrade()`) queries `GROUP BY model_type HAVING COUNT(*) > 1` before creating `uq_models_active_per_type`. When duplicates exist, it raises `RuntimeError` (`"Cannot create uq_models_active_per_type: pre-existing duplicate ACTIVE models found (gradient_boosting (2 active), standalone_kan (2 active))..."`) and leaves all model states untouched.
- **Startup Safety:** `ensure_active_model_unique_index` in `backend/app/db/session.py` logs a warning and skips creating the unique index if pre-existing duplicates exist, preventing startup crashes or silent state mutations.
- **Rollback Behaviour:** `alembic downgrade 0001_baseline` drops `uq_models_active_per_type` cleanly without altering any `ModelRecord` rows or `AuditLog` history.

---

## 4. Backup and Recovery Commands for `data/roadsafe_v2.db`

Run from `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next` (with backend server stopped):

**1. Create a timestamped backup (plus SHA-256 verification):**
```powershell
$ts = Get-Date -Format "yyyyMMdd_HHmmss"
Copy-Item "data\roadsafe_v2.db" "data\roadsafe_v2.db.bak_$ts" -Force
Get-FileHash "data\roadsafe_v2.db", "data\roadsafe_v2.db.bak_$ts" -Algorithm SHA256
```

**2. Restore from backup (if recovery is needed):**
```powershell
Copy-Item "data\roadsafe_v2.db.bak_<TIMESTAMP>" "data\roadsafe_v2.db" -Force
```

**3. Apply / Rollback Migration (ONLY after backup & administrator UI resolution of duplicates):**
```powershell
# Apply partial unique index migration:
& "C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final\.venv\Scripts\alembic.exe" upgrade head

# Rollback migration if needed (drops uq_models_active_per_type only):
& "C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final\.venv\Scripts\alembic.exe" downgrade 0001_baseline
```

---

## 5. Disposable-Database Verification Results

| Verification | Result | Details |
| :--- | :--- | :--- |
| `tests/test_phase15_migration_readiness.py` | **1/1 PASSED** (`21.54s`) | Copied actual `data/roadsafe_v2.db` & `storage_objects/` to `tmp_path`: (1) confirmed duplicates (`gradient_boosting` 2, `standalone_kan` 2), (2) verified `alembic upgrade 0002_model_active_unique_index` raised `RuntimeError` with zero silent state changes, (3) resolved duplicates as `ADMIN` via `PATCH /api/v1/models/{id}/status?status_value=INACTIVE`, (4) applied `0002_model_active_unique_index`, (5) verified `uq_models_active_per_type` blocked duplicate `ACTIVE` update with `IntegrityError`, (6) verified 2-process `spawn` concurrent activation + `rollback` + `AuditLog` persistence. |
| Playwright UI Test (`phase15_migration_readiness.mjs` on port `8018`) | **PASSED** (`21s`) | Verified on disposable copy of `data/roadsafe_v2.db`: `initialGbActiveCount=2`, `initialKanActiveCount=2`, both `Deactivate` buttons enabled, `Confirm Deactivation` modals displayed and confirmed (`afterGbActiveCount=1`, `afterKanActiveCount=1`), `MODEL_STATUS_CHANGE` visible in `History`, `0` page errors, `0` HTTP `5xx`. |

---

## 6. Approval Gate

**`data/roadsafe_v2.db` has NOT been modified.**  
Please confirm if and when you would like to:
1. Back up `data/roadsafe_v2.db`,
2. Deactivate your chosen duplicate version in `Gradient Boosting` (v1 or v2) and `Standalone KAN` (v1 or v2) via the Model Registry UI, and
3. Run `alembic upgrade head` against `data/roadsafe_v2.db`.

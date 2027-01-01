# RoadSafe AI Next — Final Folder Consolidation Preparation Report

- **Primary Project Folder:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Source Baseline Folder (Preserved Untouched):** `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final`
- **Branch / Latest Commit:** `feat/phase-12-technical-completion` / `42aefba6770bfa346905b75daa378f82d4b7e0b3` (`docs(phase16): add approved database migration execution report`)

---

## 1. Missing Academic Assets Copied & SHA-256 Verification

Inspected `research/ieee-paper/` in both folders. Existing files in `RoadSafe-AI-Next` (`main.tex`, `main.docx`, `references.bib`, `fig1_system_architecture.png`, `fig2_haka_architecture.png`, `fig3_addis_ababa_benchmark.png`, `fig4_vision_benchmarks.png`) were preserved without overwriting. Only the 5 missing assets were copied:

| File | Destination in `RoadSafe-AI-Next` | Size (Bytes) | SHA-256 (Source = Destination) |
| :--- | :--- | :---: | :--- |
| `RoadSafe_AI_Research_Paper.pdf` | `research/ieee-paper/manuscript/RoadSafe_AI_Research_Paper.pdf` | `5,482,037` | `39ADF42D66643DE96A720B0F811AD80C2B315C30F05D231740CDDE91385FC7CA` |
| `fig3_tabular_benchmark_rta.png` | `research/ieee-paper/figures/fig3_tabular_benchmark_rta.png` | `118,887` | `B37991FA83F9FC0E62CE44FE2715A3A9F0A73C8826845E9D824A85C0F0D09F03` |
| `fig4_confusion_matrices.png` | `research/ieee-paper/figures/fig4_confusion_matrices.png` | `162,696` | `8C89B59217DB6535F9AE60A292F42E06F9A87538506643C3D92B0F4EED1DD271` |
| `fig5_shap_global_haka_v3.png` | `research/ieee-paper/figures/fig5_shap_global_haka_v3.png` | `108,638` | `B04C9C425BCEC941C957C50164E9238EF90CD1AA4FBF99C1BBB332CA7F9762C9` |
| `fig6_gradcam_vision_showcase.png` | `research/ieee-paper/figures/fig6_gradcam_vision_showcase.png` | `2,300,568` | `BD600BEBD22F328E75AF74F60B7923CF8DE32C9C81FD25B6BA353D7B5E4F7071` |

---

## 2. Independent Python Virtual Environment & Dependencies

- **Created:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next\.venv` via `py -3.14 -m venv .venv` (`Python 3.14.7`).
- **Older `.venv` untouched:** `RoadSafe-AI-upgrade-roadsafe-final\.venv` was not modified or deleted.
- **Installed Packages:** All pinned dependencies from `requirements.txt` (`alembic==1.20.1`, `fastapi==0.165.0`, `sqlalchemy==2.1.9`, `torch==2.15.0`, `torchvision==0.29.2`, `scikit-learn==1.9.1`, `shap==0.54.1`, `reportlab==5.1.3`, `python-docx==1.2.0`, `pytest==9.2.0`, etc.) installed cleanly into `RoadSafe-AI-Next\.venv`.
- **Import Check:** `fastapi`, `sqlalchemy`, `alembic`, `torch`, `torchvision`, `shap`, `sklearn`, `reportlab`, `docx`, `backend.app.main` → `IMPORTS_OK`.

---

## 3. Database Verification (`data/roadsafe_v2.db`, Read-Only)

- **Alembic Revision:** `0002_model_active_unique_index`
- **SQLite Integrity Check:** `PRAGMA integrity_check` → `[('ok',)]`
- **Unique Index:** `uq_models_active_per_type` present
- **Duplicate Active Model Families:** `[]` (0 duplicates; model states unchanged)

---

## 4. Test Results (Using New `RoadSafe-AI-Next\.venv`)

### Backend (`pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py tests/test_phase14_concurrency.py tests/test_phase15_migration_readiness.py -q`)
- **Result:** **17 passed, 1 failed, 7 setup errors** (in `126.32s`).
  - **Passed (17/17):** `test_v2_backend.py`, `test_report_studio.py`, and `test_phase14_concurrency.py` all passed.
  - **Failed (1):** `tests/test_phase15_migration_readiness.py::test_disposable_copy_of_existing_db_migration_readiness` — `DID NOT RAISE RuntimeError` because `data/roadsafe_v2.db` was already migrated in Phase 16 to `0002_model_active_unique_index` with duplicates resolved, so `alembic upgrade` on a copy of it is now a no-op.
  - **Setup Errors (7):** All 7 tests in `tests/test_phase5_integration.py` failed in fixture setup with `sqlite3.IntegrityError: UNIQUE constraint failed: models.model_type` because the fixture copies `data/roadsafe_v2.db` (which now enforces `uq_models_active_per_type`) and executes raw `UPDATE models SET status='ACTIVE' WHERE model_type='logistic_regression' AND version=2` without first deactivating `version=3`.

### Frontend (`cd frontend && npm run lint && npm test && npm run build`)
- **`npm run lint` (`tsc --noEmit`):** **PASSED** (`0` errors)
- **`npm test` (`vitest run`):** **PASSED** (`11/11` tests in `12.48s`)
- **`npm run build` (`tsc -b && vite build`):** **PASSED** (`3,094` modules built in `12.32s`)

---

## 5. Git Status & Backup Exclusion

- Added `*.db.bak*` to `.gitignore` so `data/roadsafe_v2.db.bak_20261227_202921` is excluded from Git.
- Current `git status --short` (nothing committed):
  - ` M .gitignore`
  - `?? research/ieee-paper/figures/fig3_tabular_benchmark_rta.png`
  - `?? research/ieee-paper/figures/fig4_confusion_matrices.png`
  - `?? research/ieee-paper/figures/fig5_shap_global_haka_v3.png`
  - `?? research/ieee-paper/figures/fig6_gradcam_vision_showcase.png`
  - `?? research/ieee-paper/manuscript/RoadSafe_AI_Research_Paper.pdf`
  - (Plus `?? FINAL_FOLDER_CONSOLIDATION_REPORT.md` created with this report.)
- Latest commit remains `42aefba6770bfa346905b75daa378f82d4b7e0b3`.

---

## 6. Remaining Limitations & Blockers

1. **Legacy Test Fixtures Assuming Pre-Phase-16 DB State:** `tests/test_phase5_integration.py` and `tests/test_phase15_migration_readiness.py` still assume `data/roadsafe_v2.db` is at `0001_baseline` without `uq_models_active_per_type`; they should be updated in a future commit if desired (e.g., deactivating `v3` before activating `v2` in `test_phase5_integration.py`, and seeding a `0001_baseline` DB in `test_phase15_migration_readiness.py`).
2. **Uncommitted Consolidation Files:** `.gitignore`, the 5 copied research assets, and this report remain uncommitted per instructions (`Do not commit anything`).
3. **No Git Remote / Docker Execution:** No remote is configured yet, and Docker/PostgreSQL/Redis/MinIO/Celery remain unverified on this host.

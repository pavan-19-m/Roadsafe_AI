# RoadSafe AI Next — Final Integration Test Report

- **Project:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Python Environment:** `RoadSafe-AI-Next\.venv\Scripts\python.exe` (`Python 3.14.7`)
- **Node.js / npm:** `Node.js v24.12.0`, `npm 11.6.2`
- **Three-Folder Consolidation Scope Confirmed:** No application code or dependency files changed after inspecting `D:\RoadSafe-AI-upgrade-roadsafe-final` (orphaned `scene_training` / `LargeDatasetNotice` / `openpyxl==3.1.5` excluded).

---

## 1. Test & Verification Matrix

| Check | Command / Scope | Result | Notes |
| :--- | :--- | :--- | :--- |
| Python Runtime & Imports | `.venv\Scripts\python.exe` import of `fastapi`, `sqlalchemy`, `alembic`, `torch`, `torchvision`, `shap`, `sklearn`, `reportlab`, `docx`, `backend.app.main` | **PASS** | `Python 3.14.7`, `IMPORTS_OK` |
| Backend Regression Suites (5 suites) | `pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py tests/test_phase14_concurrency.py tests/test_phase15_migration_readiness.py -q` | **PASS (25/25)** | `181.99s` (`0` failed, `0` skipped) |
| Opt-In Upgrade Suite | `ROADSAFE_UPGRADE_TEST=1 pytest tests/test_upgrade.py -v` (disposable `%TEMP%` DB copy) | **PASS (4/4)** | `41.91s` (`0` failed) |
| Frontend Typecheck | `cd frontend && npm run lint` (`tsc --noEmit`) | **PASS** | `0` errors |
| Frontend Unit Tests | `cd frontend && npm test` (`vitest run`) | **PASS (11/11)** | `12.48s` |
| Frontend Production Build | `cd frontend && npm run build` (`tsc -b && vite build`) | **PASS** | `3,094` modules built in `12.32s` |
| API & Active Model Loading Smoke Test | Disposable DB copy: `/api/v1/health`, `/api/v1/ready`, `load_registered_model_and_preprocessor` for `haka`, `standalone_kan`, `gradient_boosting`, `logistic_regression` | **PASS** | `SMOKE_API_AND_MODELS_OK` |
| Production DB Integrity (`data/roadsafe_v2.db`, Read-Only) | `alembic_version`, `PRAGMA integrity_check`, active models | **PASS** | `0002_model_active_unique_index`, `ok`, 7 active models unchanged |
| Docker / PostgreSQL / Redis / MinIO / Celery | Live container/service execution | **NOT VERIFIED** | Tools not installed on this Windows host |

# Phase 5 Environment Audit — RoadSafe-AI-Next

**Branch:** `feat/phase-5-integration-testing`  
**Base Commit:** `191958d2a9b30263e4c066fc17dfa339a70def65` (`feat/phase-4-ui-ux-3d`)

---

## 1. Runtime & Toolchain Inventory

| Component | Observed Host Version | Target / Configured Version | Status & Notes |
|---|---|---|---|
| **Python** | `3.14.7` (`.venv` & host) | `3.12-slim` (`Dockerfile.backend`) | **Discrepancy noted:** All `requirements.txt` packages (`fastapi==0.165.0`, `torch==2.15.0`, `torchvision==0.29.2`, `scikit-learn==1.9.1`, `shap==0.54.1`, `sqlalchemy==2.1.9`, `alembic==1.20.1`, `reportlab==5.1.3`, `python-docx==1.2.0`) run on Python 3.14.7; Python 3.12 Docker image build could not be executed locally because Docker is not installed. |
| **Node.js / npm** | `v24.12.0` / `11.6.2` | `node:22-alpine` (`Dockerfile.frontend`) | Installed; `frontend/node_modules` & `frontend/package-lock.json` present. |
| **Docker / Compose** | **Not installed** (`docker` command not found) | `docker-compose.yml` (Postgres 16, Redis 7, MinIO, Celery, Backend, Frontend) | **Blocker for Stage G:** Live Docker/Postgres/MinIO/Celery containers cannot be started on this host. |
| **Database** | SQLite (`data/roadsafe_v2.db`, Alembic `0001_baseline`) | SQLite (local/CI) or PostgreSQL 16 (Docker) | Verified via Alembic `upgrade head` / `downgrade base` on disposable SQLite DBs. |
| **Object Storage** | `LocalStorage` (`./storage_objects`) | `local` or `s3` (MinIO) | Verified locally; 21 checkpoints & 3 preprocessors intact. |
| **Background Jobs** | `USE_CELERY_BROKER=false` (`threading.Thread` fallback) | Celery 5.7.0 + Redis 8.2.0 | Local thread fallback active for batch SHAP, damage training, and async reports. |
| **Test Suites** | `tests/test_v2_backend.py`, `tests/test_report_studio.py`, `tests/test_upgrade.py`, `frontend/src/test/App.test.tsx` | Same | Clean working tree before Phase 5 additions. |

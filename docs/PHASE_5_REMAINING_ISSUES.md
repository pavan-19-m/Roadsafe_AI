# Phase 5 Remaining Issues & Blockers — RoadSafe-AI-Next

1. **Docker & Multi-Service Stack Unavailable Locally (Stage G Blocker):**
   - `docker` is not installed on this Windows host, so `docker-compose.yml` (PostgreSQL 16, Redis 7, MinIO, Celery worker, Nginx) and `Dockerfile.backend` (`python:3.12-slim`) could not be executed locally.
   - **Reproducible Verification Command (on any Docker-capable host):**
     ```bash
     cp .env.example .env
     # Set a real >=32-char SECRET_KEY in .env
     docker compose up --build -d
     docker compose exec backend alembic upgrade head
     ```
2. **Host Python Version (`3.14.7`) vs. Docker Target (`3.12-slim`):**
   - All dependencies and tests pass on Python `3.14.7`; Python `3.12` container build should be verified in CI/Docker.
3. **`tests/test_upgrade.py` (Opt-in Suite):**
   - Requires `ROADSAFE_UPGRADE_TEST=1` against a pre-seeded disposable DB/storage copy; covered functionally by `test_phase5_integration.py` + `test_v2_backend.py` + `test_report_studio.py`.
4. **Quarantined Image Datasets:**
   - `data/images/train/` and `Vehicle_Severity_Training.zip` remain quarantined from new training until external licensing/source metadata is documented.

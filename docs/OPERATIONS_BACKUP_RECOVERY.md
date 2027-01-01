# Operations, Backup & Recovery Guide — RoadSafe AI Next

## 1. Database Backup & Restore (SQLite Local Mode)
- **Backup (non-destructive):** Copy `data/roadsafe_v2.db` while writes are quiesced (or using `sqlite3 data/roadsafe_v2.db ".backup data/roadsafe_v2.bak.db"`).
- **Restore:** Stop the FastAPI server, copy the verified backup over `data/roadsafe_v2.db`, and run `alembic current` to confirm schema revision `0002_model_active_unique_index`.

## 2. Object Storage Backup
- Back up `./storage_objects/` (datasets, model artifacts, Grad-CAM overlays, and Report Studio outputs) alongside the database so `ReportRecord.file_path` and `ModelRecord.artifact_path` stay synchronized.

## 3. Migration Safety
- Always test Alembic migrations on a disposable copy of `roadsafe_v2.db` before applying `alembic upgrade head` or `alembic downgrade base`.

## 4. Background Workers & Docker Limitation
- When `USE_CELERY_BROKER=false` (local Windows mode), training and Report Studio jobs execute in-process via FastAPI background tasks.
- When `USE_CELERY_BROKER=true`, Redis 7, PostgreSQL 16, MinIO, and Celery workers are defined in `docker-compose.yml` (not verified live on this host because Docker is not installed).

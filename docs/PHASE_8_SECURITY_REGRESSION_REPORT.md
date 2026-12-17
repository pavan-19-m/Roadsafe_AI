# Phase 8 Security & Regression Report — RoadSafe-AI-Next

| Control / Check | Classification | Evidence |
|---|---|---|
| Authentication, JWT & Argon2id | **VERIFIED** | `test_auth_and_rbac`, `test_stage_b_alembic_fresh_upgrade_downgrade_and_api_auth`, live `/login` E2E. |
| RBAC Enforcement (`ADMIN` / `ANALYST` / `VIEWER`) | **VERIFIED** | `test_report_studio_empty_data_and_rbac`, `test_settings_version_and_access`, live `VIEWER` blocked from `/admin/users`. |
| Upload Validation & Path Security | **VERIFIED** | `test_upload_security_rejects_malicious`, `test_one_class_rejected_before_queue`, live `128×128` PNG vs `8×8` rejection (`400`). |
| Secret Handling & Non-Dev Guards | **VERIFIED** | `backend/app/core/config.py` rejects placeholder `SECRET_KEY` and default MinIO creds outside `development`/`test`. |
| Model Checkpoints, Datasets & IEEE Paper Integrity | **VERIFIED** | `git status` confirms zero modifications to `saved_models/`, `bundled_runtime/`, `data/`, `storage_objects/`, `research/ieee-paper/`, or original `RoadSafe-AI-upgrade-roadsafe-final`. |
| Docker / PostgreSQL / MinIO / Celery Live Stack | **BLOCKED** | Docker daemon not installed on this Windows host (unchanged from Phase 5–6). |

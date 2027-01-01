# RoadSafe AI Next — Three-Folder Dependency Reconciliation Report

- **Folders Compared:**
  1. `D:\RoadSafe-AI-upgrade-roadsafe-final`
  2. `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final`
  3. `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Active Independent Python Environment:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next\.venv` (`Python 3.14.7`)
- **Node.js / npm:** `Node.js v24.12.0`, `npm 11.6.2`

---

## 1. Python Dependencies (`requirements.txt`)

- **D: Original vs. C: Desktop Older Baseline:** Identical except D: includes `openpyxl==3.1.5`. Read-only `Select-String` across both `D:\...\backend` and `RoadSafe-AI-Next\backend` confirmed `openpyxl` is **not imported anywhere**; therefore `openpyxl==3.1.5` was excluded from `RoadSafe-AI-Next/requirements.txt`.
- **C: Desktop Older Baseline vs. `RoadSafe-AI-Next`:** Identical pinned versions across all shared packages (`alembic==1.20.1`, `fastapi==0.165.0`, `sqlalchemy==2.1.9`, `torch==2.15.0`, `torchvision==0.29.2`, `scikit-learn==1.9.1`, `shap==0.54.1`, `celery==5.7.0`, `redis==8.2.0`, `boto3==1.44.13`, `psycopg2-binary==2.9.13`, `pytest==9.2.0`), with `python-docx==1.2.0` and `reportlab==5.1.3` added in `RoadSafe-AI-Next` for Phase 2 Report Studio DOCX/PDF exports.
- **Clean-Environment Verification:** Installed cleanly into `RoadSafe-AI-Next\.venv`; `IMPORTS_OK` verified.

---

## 2. Frontend Dependencies (`frontend/package.json` & `frontend/package-lock.json`)

- **Runtime Dependencies:** Identical across all 3 folders (`react ^19.0.0`, `react-dom ^19.0.0`, `react-router-dom ^7.2.0`, `@tanstack/react-query ^5.66.0`, `three ^0.187.0`, `@react-three/fiber ^9.8.2`, `@react-three/drei ^10.7.9`, `framer-motion ^14.14.0`, `recharts ^2.15.1`, `tailwindcss ^4.0.9`, `typescript ^5.7.3`).
- **DevDependency Difference:** `playwright ^1.66.0` added in `RoadSafe-AI-Next` for automated E2E/visual verification. `frontend/package-lock.json` is present in all 3 folders.

---

## 3. Environment & Container Configuration

- **`.env.example`:** Hardened in `RoadSafe-AI-Next` with safe placeholder secrets (`SECRET_KEY`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`).
- **`docker-compose.yml`, `Dockerfile.backend`, `Dockerfile.frontend`:** Byte-identical across all 3 folders (`Dockerfile.backend` targets Python 3.12; `docker`, `psql`, `redis-server`, and `minio` are not installed on this Windows host, so containerized execution remains `NOT VERIFIED`).

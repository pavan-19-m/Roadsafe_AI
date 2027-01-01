# RoadSafe AI Next

**RoadSafe AI Next** is the preserved and hardened foundation for the next-generation road safety analytics, severity prediction, computer vision, and explainable AI (XAI) platform, migrated from `RoadSafe-AI` (`upgrade/roadsafe-final`).

---

## Preserved Core Capabilities

- **Tabular ML Suite:** HAKA (Autoencoder + `LatentFeatureAttention` + `KANLinear`), Standalone KAN, Logistic Regression (`class_weight="balanced"`), and HistGradientBoostingClassifier (**Random Forest is excluded from the required suite**).
- **Computer Vision & Detection:** Accident Scene CNN (`ResNet18`), Road Hazard CNN (`RoadHazardCNN` 4-conv), Vehicle Damage Severity (`ResNet18` 3-class), and `FasterRCNN-ResNet50-FPN-V2` object detection.
- **Explainable AI (XAI):** Global & local probability-space SHAP (`LinearExplainer`, `TreeExplainer`/Kernel, `KernelExplainer` with additivity check `<= 1e-4`), Grad-CAM (`layer4[-1]` / `conv4`), 8-section SHAP reasoning reports, and 6-section structured image reports.
- **Platform & Security:** FastAPI + SQLAlchemy + Alembic (`0001_baseline`–`0002_model_active_unique_index`), React 19 + TypeScript + Three.js/R3F 3D scenes, Argon2id + HS256 JWT + rotating refresh tokens + double-submit CSRF + RBAC (`ADMIN`/`ANALYST`/`VIEWER`), and database-enforced single-active-model concurrency protection.
- **Automatic Report Generation Studio (Phase 2):** 11 report categories + one-click Complete System Report, automatic data collection from DB/storage, Matplotlib charts & Grad-CAM embedding, and authenticated **PDF (`reportlab`), DOCX (`python-docx`), Markdown, and CSV** exports.

---

## Prerequisites & Runtime Compatibility

- **Python:** Tested on **Python 3.14.7** (local host) and targeted for **Python 3.12+** (`Dockerfile.backend`).
- **Node.js:** Tested on **Node.js v24.12.0** and **npm 11.6.2**.
- **Optional Infrastructure:** PostgreSQL 16, Redis 7, MinIO (via `docker-compose.yml`).

---

## Installation & Local Development Setup

### 1. Environment Configuration
Copy `.env.example` to `.env` and set a strong `SECRET_KEY` (required when `APP_ENV=production`):
```bash
cp .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 2. Backend Setup
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt

# Apply Alembic baseline migrations
alembic upgrade head

# Start API server
python run.py --no-browser
```
API docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup
```bash
cd frontend
npm ci
npm run dev
```
Frontend dev server: `http://127.0.0.1:5173` (proxies `/api` to `http://127.0.0.1:8000`).

---

## Verification Commands

```bash
# Backend isolated regression, Report Studio, concurrency, and migration readiness suites
.\.venv\Scripts\python.exe -m pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py tests/test_phase14_concurrency.py tests/test_phase15_migration_readiness.py -v

# Opt-in upgrade suite (ALWAYS use a disposable copy of data/roadsafe_v2.db & storage_objects/)
# Set ROADSAFE_UPGRADE_TEST=1, DATABASE_URL, LOCAL_STORAGE_DIR, USE_CELERY_BROKER=false
.\.venv\Scripts\python.exe -m pytest tests/test_upgrade.py -v

# Frontend typecheck, unit tests, and production build
cd frontend && npm run lint && npm test && npm run build
```

---

## Model Registry & Known Limitations

- **Logistic Regression (`v3` ACTIVE vs. `v2` INACTIVE):** `v3` uses a **2-feature schema** (`speed_kmh`, `surface`) from fixture training (`macro_f1 = 0.2384`); the Prediction UI dynamically renders only those 2 fields when `v3` is selected. `v2` (`macro_f1 = 0.2891`) uses the full 16-column schema and can be activated by an administrator via the Model Registry UI.
- **Vehicle Damage Severity (`v2` ACTIVE vs. `v1` INACTIVE):** `v2` was validated on **6 fixture samples** (`macro_f1 = 0.1667`, `fixture-a.zip` / `fixture-b.zip`) and is flagged with a low-sample warning in the UI. `v1` (`248` validation samples) uses `Vehicle_Severity_Training.zip`, whose external dataset licensing remains unresolved. Vehicle damage outputs classify visible vehicle damage (`Minor` / `Moderate` / `Severe`) and **never** establish human injury severity.
- **Bundled Runtime Artifacts:** Three tracked files in `bundled_runtime/` exceed 5 MB (`accident_scene_cnn_v1_76a751cd.pt` 44.8 MB, `vehicle_damage_resnet18_...pt` 44.8 MB, `82450aca64b046deb64e8e66a3f0d56a.zip` 14.2 MB); all are under GitHub's 100 MB limit and retained for cold-start restoration.

---

## Troubleshooting & Security Notes

- **Production Secrets:** When `APP_ENV` is not `development` or `test`, `SECRET_KEY` must be set to a random >=32-character string and `DEBUG` must be `false`.
- **Infrastructure Status:** Docker, PostgreSQL 16, Redis 7, MinIO, and Celery distributed worker execution are **not verified** on this Windows host (local validation used single-process SQLite + `LOCAL_STORAGE_DIR` + `USE_CELERY_BROKER=false`). Run `docker compose up --build -d` and `docker compose exec backend alembic upgrade head` on a Docker-enabled target host before multi-service production deployment.
- **IEEE Research Manuscript:** Located in `research/ieee-paper/` (`manuscript/RoadSafe_AI_Research_Paper.pdf`, `manuscript/main.docx`, and `manuscript/main.tex`). Not exposed on the website.

---

## Dataset Provenance Notice

- `data/rta_dataset_raw.csv` (12,316 rows) is the **real Addis Ababa Road Traffic Accident dataset** (Addis Ababa, Ethiopia) — never classified as Bengaluru or Indian data.
- `data/indian_roads_dataset.csv`, `storage_objects/datasets/...indian_roads_dataset_utf8.csv`, and `Bengaluru_SYNTHETIC_Training_01..08.csv` are **synthetic datasets** (`is_synthetic = 1` in `data/roadsafe_v2.db`).
- `data/images/train/` (Plain vs Pothole) and `Vehicle_Severity_Training.zip` have unresolved original external licensing/source metadata and are quarantined from new training until resolved.

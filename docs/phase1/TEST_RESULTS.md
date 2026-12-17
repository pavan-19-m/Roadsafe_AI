# Phase 1 Test Results — RoadSafe-AI-Next

| Check | Exact Command | Result | Scope & Notes |
|---|---|---|---|
| **Backend Regression Suite** | `pytest tests/test_v2_backend.py -v` (in `RoadSafe-AI-Next`) | **PASSED (11/11 in 153.09s)** | Isolated `tempfile.mkdtemp` DB & storage; tests health/ready, auth/RBAC, upload security, preprocessing/leakage/4 models + SHAP, Grad-CAM, EDA/PDF report, 24-image batch + structured report, HAKA ablation, hotspots. |
| **Frontend Typecheck (`lint`)** | `npm run lint` (`tsc --noEmit`) | **PASSED (0 errors)** | Executed after removing prefilled credentials from `LoginPage.tsx`. |
| **Frontend Unit Tests** | `npm test` (`vitest run`) | **PASSED (3/3 in 14.35s)** | `src/test/App.test.tsx` (Landing Page without WebGL, LoginPage render & toggle). |
| **Frontend Production Build** | `npm run build` (`tsc -b && vite build`) | **PASSED (built in 18.06s)** | 3,092 modules transformed; `dist/` generated cleanly. |
| **Alembic Migration Test** | `alembic upgrade head` & `alembic downgrade base` | **PASSED** | Verified against disposable empty SQLite DB (`scratch/disposable_empty.db`) and stamped `RoadSafe-AI-Next/data/roadsafe_v2.db`. |
| **Security Config Validation** | `Settings(APP_ENV='production', ...)` | **PASSED** | Confirmed `APP_ENV='production'` rejects empty/placeholder `SECRET_KEY` and `DEBUG=True`. |
| **Artifact Checksum Audit** | `migrate_to_next.py` | **PASSED (285/285, 0 mismatches)** | All 21 checkpoints/preprocessors and datasets verified byte-identical after copy. |
| **Original Repo Integrity** | SHA-256 of `RoadSafe-AI-upgrade-roadsafe-final/data/roadsafe_v2.db` | **UNCHANGED** | `3be44d6855a2d5df821089cb780cbe032d38d32bf6e4010d65c31966263e9ee2` before & after. |

## Not Executed in Phase 1
- `tests/test_upgrade.py`: Opt-in suite requiring `ROADSAFE_UPGRADE_TEST=1` against a pre-seeded disposable copy; deferred to Phase 5 / disposable CI verification.
- PostgreSQL / MinIO / Celery Docker integration: Not run in this local phase (Phase 1 targets SQLite baseline + local verification).

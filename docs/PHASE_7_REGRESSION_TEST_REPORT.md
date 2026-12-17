# Phase 7 Pre-Push Regression Test Report — RoadSafe-AI-Next

| Suite / Command | Result | Scope |
|---|---|---|
| `npm run lint` (`tsc --noEmit`) | **PASSED (0 errors)** | Complete TypeScript frontend after all Phase 7 UI/UX edits. |
| `npm test` (`vitest run`) | **PASSED (5/5 in 5.48s)** | `App.test.tsx` (Landing, Login, Register URL sync, ShapReasoningReport, Grouped Layout). |
| `npm run build` (`tsc -b && vite build`) | **PASSED (8.09s)** | Production client bundle (`frontend/dist/`). |
| `pytest tests/test_v2_backend.py tests/test_report_studio.py -v` | **PASSED (13/13 in 111.34s)** | Complete v2 backend (11/11) and Report Studio (2/2: 11 categories, PDF/DOCX/MD/CSV, charts, async jobs, RBAC). |
| `pytest tests/test_phase5_integration.py -v` (standalone process) | **PASSED (4/4 in 30.21s)** | Alembic migration/rollback, v2 model inference, SHAP, Grad-CAM, and seeded Report Studio integration. *(Note: `test_phase5_integration.py` binds `DATABASE_URL` at module import time, so it must run in its own pytest process rather than sharing a process with `test_v2_backend.py`'s module-level SQLAlchemy `engine` singleton.)* |
| `pytest tests/test_upgrade.py -v` (`ROADSAFE_UPGRADE_TEST=1`) | **PASSED (4/4 in 21.37s in Phase 6)** | No backend/ML files changed in Phase 7; Phase 6 disposable-copy result remains applicable. |

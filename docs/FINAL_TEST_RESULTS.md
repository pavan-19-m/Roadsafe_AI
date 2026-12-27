# Final Test Results — RoadSafe-AI-Next (Phase 11)

| Suite / Check | Result | Scope |
|---|---|---|
| `npm run lint` (`tsc --noEmit`) | **PASSED (0 errors)** | Full TypeScript frontend |
| `npm test` (`vitest run`) | **PASSED (10/10 in 16.10s)** | Landing, Login, Nav, AI Orb, Direct URL, SHAP, AnalysisPage, ExperimentsPage |
| `npm run build` (`vite build`) | **PASSED (8.29s)** | 3,094 modules built to `frontend/dist/` |
| `pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py -v` | **PASSED (19/19 in 129.71s)** | Backend, Report Studio, Alembic, v2 inference, SHAP/Grad-CAM, RBAC, Batch SHAP recovery & worker failure |
| `ROADSAFE_UPGRADE_TEST=1 pytest tests/test_upgrade.py -v` | **PASSED (4/4 in 37.07s)** | Disposable copy of `roadsafe_v2.db` & `storage_objects/` |
| Live Edge Multi-Viewport Audit (`http://127.0.0.1:8003/`) | **PASSED (120/120)** | 30 routes × 4 viewports (`1440×900`, `1366×768`, `768×1024`, `390×844`), 0 overflows, 0 empty pages, 0 JS errors, 0 HTTP 5xx |

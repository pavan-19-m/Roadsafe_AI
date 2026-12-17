# Phase 8 End-to-End Functional Test Report — RoadSafe-AI-Next

## 1. Live Playwright E2E Workflow Results (Disposable Server `http://127.0.0.1:8018`)

| # | Workflow | Status | Observed Evidence |
|---|---|---|---|
| 1 | Login & Logout | **VERIFIED** | Logged in via `/login` UI form (`200 OK` -> `/dashboard`), signed out cleanly (`-> /login`). |
| 2 | Section Navigation | **VERIFIED** | Sidebar links navigated `/dashboard` -> `/models` -> `/reports`. |
| 3 | Upload & Validate Dataset | **VERIFIED** | Uploaded 60-row CSV on `/datasets` (`POST /api/v1/datasets` returned `200`). |
| 4 | View Dataset Information | **VERIFIED** | `/datasets/1` rendered dataset metadata and summary content. |
| 5 | Select Active v2 Model & Predict | **VERIFIED** | `/prediction` auto-selected `Proposed HAKA` (`ACTIVE`) and returned `200 OK` (`predicted_severity: "Minor"`). |
| 6 | View SHAP Explanations | **VERIFIED** | `reasoning_report` rendered on `/prediction` and `/explainability/shap` loaded SHAP analysis. |
| 7 | Upload Accident Image & Grad-CAM | **VERIFIED** | Uploaded `128×128` PNG on `/images` (`POST /api/v1/images/analyze` returned `200 OK` with `target_layer`, `target_class_explained`, `object_detections`, `structured_report`). |
| 8 | Models & Experiments | **VERIFIED** | `/models` and `/experiments` rendered HAKA/KAN/baseline inventory and experiment history. |
| 9 | Report Studio Generate, Poll, History & Download | **VERIFIED** | `POST /api/v1/reports` returned `202 Accepted`; UI polled until completion and downloaded a valid PDF artifact. |
| 10 | RBAC & Protected Actions | **VERIFIED** | `VIEWER` account blocked from `/admin/users` and redirected to `/dashboard`. |

## 2. Automated Suite Summary
- `npm run lint` (`tsc --noEmit`): **VERIFIED** (0 errors)
- `npm test` (`vitest run`): **VERIFIED** (5/5 passed in 8.23s)
- `npm run build` (`vite build`): **VERIFIED** (3,092 modules built in 11.95s)
- `pytest tests/test_v2_backend.py tests/test_report_studio.py tests/test_phase5_integration.py -v`: **VERIFIED** (17/17 passed in 125.60s)
- `ROADSAFE_UPGRADE_TEST=1 pytest tests/test_upgrade.py -v` (disposable DB & storage): **VERIFIED** (4/4 passed in 28.22s)

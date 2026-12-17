# Phase 7 Full Application UI Inventory — RoadSafe-AI-Next

**Branch:** `feat/phase-7-complete-ui-ux`  
**Base Commit:** `a4d6a92b39cc6efd2f3e8d25d80aea6d9f566b23` (`feat/phase-6-final-audit`)

---

## 1. Complete Route & Page Inventory (`frontend/src/App.tsx`)

| Route(s) | Component | Access | Current UI Condition (Pre-Phase 7 Overhaul) |
|---|---|---|---|
| `/` | `LandingPage` (`components/landing/*`, `scenes/*`) | Public | Good dark theme + lazy 3D; needs tighter visual rhythm & clear CTAs. |
| `/research` | `ResearchPage` | Public | Existing public docs & BibTeX viewer (preserve; no Research Paper Studio). |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | `LoginPage` | Public | Hardened in Phase 4; needs cleaner enterprise auth framing. |
| `/dashboard` | `DashboardPage` | All Auth | Upgraded in Phase 4; needs richer quick-navigation & KPI hierarchy. |
| `/datasets`, `/datasets/:id`, `/data-quality` | `DatasetsPage` (+ `CsvMappingFields`) | All Auth | **28 legacy `slate`/`teal` classes**; `:id` param ignored; cramped table/upload layout. |
| `/analysis` | `AnalysisPage` | All Auth | **4 legacy `slate` classes**; needs structured EDA cards & chart polish. |
| `/hotspots` | `HotspotsPage` | All Auth | Needs unified `.rs-card`/`.rs-table` & clear geographic summary. |
| `/models`, `/models/evaluation`, `/models/registry` | `ModelsPage` | All Auth | Needs cleaner comparison vs. registry separation, responsive tables, and `ConfirmDialog`. |
| `/models/training` | `TrainingPage` | ADMIN, ANALYST | **Legacy `slate` classes**, bare `<details>` & unstyled controls; needs grouped hyperparams & live job progress. |
| `/prediction` | `PredictionPage` (+ `BatchPrediction`, `ShapReasoningReport`) | ADMIN, ANALYST | **2 legacy `slate` classes**; form fields need clearer grouping, labels, and result hierarchy. |
| `/simulator` | `SimulatorPage` | ADMIN, ANALYST | Needs cleaner side-by-side baseline vs. scenario delta presentation. |
| `/batch-prediction` | `BatchPredictionPage` (+ `BatchPrediction`) | ADMIN, ANALYST | **5 legacy `slate` classes** in `BatchPrediction.tsx`; needs unified upload/job/export UX. |
| `/explainability/shap` | `ExplainabilityPage` (+ `ShapReasoningReport`) | All Auth | **3 legacy `slate` classes**; needs clear global vs. local SHAP tabs & additivity callout. |
| `/images` | `ImagesPage` (+ `DamageSeverity`) | All Auth | **4 legacy `slate` classes** in `DamageSeverity.tsx`; needs unified multimodal vision workbench layout. |
| `/images/gradcam`, `/gallery` | `GalleryPage` | All Auth | **1 legacy `slate` class**; needs responsive grid & accessible modal controls. |
| `/experiments` | `ExperimentsPage` | All Auth | Needs unified `.rs-table` & status/progress badges. |
| `/reports` | `ReportsPage` | All Auth | Phase 2 Report Studio (preserve all 11 categories, charts, PDF/DOCX/MD/CSV, async polling). |
| `/profile`, `/settings` | `SettingsPage` | All Auth | **2 legacy `slate` classes**; needs clear profile + experiment settings cards. |
| `/admin/users`, `/admin/audit`, `/admin/system` | `AdminPage` | ADMIN | Upgraded in Phase 4 with URL-synced tabs. |

---

## 2. Navigation & Global Shell (`frontend/src/components/Layout.tsx`)
- Flat 18-item sidebar list without logical grouping (`Core`, `Prediction & XAI`, `Vision`, `Data & Models`, `Governance`).
- Header shows basic breadcrumbs; lacks active section context and mobile-friendly spacing.

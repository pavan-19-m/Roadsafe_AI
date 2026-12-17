# Phase 4 UI/UX Implementation Plan — RoadSafe AI Next

---

## Stage B: Unified Design System
- Expand `frontend/src/index.css` with complete semantic CSS variables (`--rs-success`, `--rs-warning`, `--rs-danger`, `--rs-info`), accessible `:focus-visible` rings, and reusable `.rs-input`, `.rs-select`, `.rs-btn-secondary`, `.rs-table`, and `.rs-badge` utility classes.
- Upgrade `frontend/src/components/UiPrimitives.tsx` with `ConfirmDialog`, `ToastBanner` / `NoticeAlert`, `FormField`, and consistent `StatCard`, `StatusBadge`, `EmptyState`, `ErrorAlert`, `LoadingSkeleton`.
- Upgrade `frontend/src/components/Layout.tsx` with grouped navigation sections, `"Report Studio"` label, active route title/breadcrumbs, and skip-to-content accessibility link (`#main-content`).

## Stage C: Landing Page & 3D Performance Upgrade
- Lazy-load `RoadScene` and `ModelPipelineScene` via `React.lazy` + `Suspense` so `three-vendor` loads asynchronously without blocking initial paint.
- Pause/reduce `useFrame` animation when `reducedMotion` is enabled or via `frameloop={reducedMotion ? "demand" : "always"}` + `IntersectionObserver` visibility pausing.
- Upgrade `HeroSection.tsx`, `AIVisualization.tsx`, `Navbar.tsx`, `GradCAMShowcase.tsx`, and `ModelSection.tsx` with cleaner visual hierarchy, responsive spacing, and rich SVG/card fallbacks when WebGL is unavailable.

## Stage D & E: Application Pages & Report Studio Preservation
- **Auth (`LoginPage.tsx`):** Sync `mode` with URL (`/login`, `/register`, `/forgot-password`, `/reset-password`) and add proper `<label htmlFor>` + validation feedback.
- **Core Analytics Pages (`DashboardPage`, `DatasetsPage`, `AnalysisPage`, `HotspotsPage`, `ModelsPage`, `TrainingPage`, `PredictionPage`, `SimulatorPage`, `BatchPredictionPage`, `ExplainabilityPage`, `ImagesPage`, `GalleryPage`, `ExperimentsPage`, `SettingsPage`, `AdminPage`):** Apply unified `.rs-*` design system, responsive grids/tables, clear empty/loading/error states, and URL-aware Admin tabs (`/admin/users`, `/admin/audit`, `/admin/system`).
- **Report Studio (`ReportsPage.tsx`):** Preserve all Phase 2 functionality (11 categories, Complete System Report, async polling, PDF/DOCX/MD/CSV downloads, chart previews, history filters) and refine accessibility (`<label htmlFor>`) and visual polish.
- **Strict Rule:** Do NOT add any Research Paper Studio UI or backend endpoints.

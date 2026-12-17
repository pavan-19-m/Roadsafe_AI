# Phase 4 Frontend Audit — RoadSafe AI Next

**Branch:** `feat/phase-4-ui-ux-3d`  
**Scope:** Complete React 19 + TypeScript + Three.js/R3F frontend (`frontend/src/`).

---

## 1. Design System & Styling Inconsistencies
- `frontend/src/index.css` defines only `--rs-bg`, `--rs-surface`, `--rs-surface-elevated`, `--rs-border`, `--rs-accent`, `--rs-text`, `.rs-card`, and `.rs-btn-primary` — no standardized `.rs-input`, `.rs-select`, `.rs-btn-secondary`, `.rs-table`, focus-visible rings, or semantic status tokens.
- Several pages (`TrainingPage`, `ModelsPage`, `ExplainabilityPage`, `PredictionPage`, `DamageSeverity`, `AdminPage`) mix bare Tailwind `slate-900`/`slate-950` classes, `<details>`, and unstyled `<button className="underline">` elements with the `#101820` / `#172633` / `#E04F45` theme.

## 2. Navigation, Routing & Auth UX Issues
- `Layout.tsx` still labels `/reports` as `"Reports (MD / PDF)"` instead of `"Report Studio"` (Phase 2 added DOCX, CSV, charts, and 11 categories).
- `LoginPage.tsx` initializes `mode` to `"login"` regardless of `/register`, `/forgot-password`, or `/reset-password` URLs, and lacks explicit `<label htmlFor>` associations on inputs.
- `/datasets/:id` & `/data-quality` render identical `DatasetsPage`; `/admin/users`, `/admin/audit`, `/admin/system` render identical `AdminPage` without initial tab selection.

## 3. 3D Scenes & Performance (`frontend/src/scenes/`, `HeroSection.tsx`, `AIVisualization.tsx`)
- `HeroSection.tsx` and `AIVisualization.tsx` import `RoadScene` and `ModelPipelineScene` **eagerly** instead of `React.lazy` + `Suspense`, pulling the 1.18 MB `three-vendor` chunk into the initial landing bundle.
- `RoadScene.tsx` runs `useFrame` continuously even when `reducedMotion` is true or when the canvas is scrolled out of view (`frameloop` is always `"always"`).
- Non-WebGL / reduced-motion fallback in `HeroSection` and `AIVisualization` is minimal text rather than a crisp, informative visual fallback.

## 4. Accessibility & Responsiveness
- Missing `focus-visible` outline styles across buttons, links, and form controls.
- Missing `<label htmlFor>` associations on several forms (`LoginPage`, `ReportsPage`, `PredictionPage`, `SimulatorPage`).
- Wide tables (`ModelsPage`, `DatasetsPage`, `ExperimentsPage`, `AdminPage`) need consistent `overflow-x-auto` wrappers and responsive padding.
- Direct `<a href>` / `<img src>` API links in `DatasetsPage` and `ImagesPage` / `GalleryPage` should remain reliable with authenticated sessions.

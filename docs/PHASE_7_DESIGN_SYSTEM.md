# Phase 7 Design System — RoadSafe-AI-Next

## 1. Color Tokens (`frontend/src/index.css`)
- **Canvas & Surfaces:** `--rs-bg: #0D151D`, `--rs-surface: #14222E`, `--rs-surface-elevated: #1B2D3D`, `--rs-border: #243A4E`.
- **Brand & Semantic:** `--rs-accent: #E04F45`, `--rs-accent-hover: #EA635A`, `--rs-info: #38BDF8`, `--rs-success: #22C55E`, `--rs-warning: #F59E0B`, `--rs-danger: #EF4444`.
- **Typography:** `--rs-text: #F2F4F5`, `--rs-text-muted: #9FB0BF`, Inter / system sans-serif stack, `focus-visible` 2px `#38BDF8` outline.

## 2. Reusable Component & CSS Primitives
- **Cards & Tables:** `.rs-card`, `.rs-card-elevated`, `.rs-table-wrap`, `.rs-table` (sticky/contrasting `th`, hover rows, horizontal scroll on small viewports).
- **Controls:** `.rs-input`, `.rs-select`, `.rs-btn-primary`, `.rs-btn-secondary`.
- **React Primitives (`UiPrimitives.tsx`):** `PageHeader`, `StatCard`, `StatusBadge`, `EmptyState`, `ErrorAlert`, `NoticeAlert`, `FormField`, `ConfirmDialog`, `LoadingSkeleton`.
- **Shell (`Layout.tsx`):** 5-group sidebar navigation (`Overview`, `Prediction & XAI`, `Computer Vision`, `Data & Models`, `Reporting & System`), skip-to-main-content link, sticky header with breadcrumbs and Report Studio shortcut.

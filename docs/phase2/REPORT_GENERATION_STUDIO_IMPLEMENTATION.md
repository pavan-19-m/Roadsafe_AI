# Report Generation Studio Implementation — RoadSafe AI Next (Phase 2)

## 1. Architecture Overview

The Automatic Report Generation Studio replaces the basic v2 Markdown/Matplotlib-text report endpoint with a modular, zero-fabrication, multi-format reporting pipeline under `backend/app/services/report_studio/` and `frontend/src/pages/ReportsPage.tsx`.

### Backend Modules
- `backend/app/services/report_studio/catalog.py`: Defines all 11 report categories (`complete_system`, `accident_analysis`, `severity_prediction`, `dataset_analysis`, `model_evaluation`, `haka_analysis`, `shap_explainability`, `gradcam_analysis`, `road_hazard`, `vehicle_damage`, `experiment_evaluation`) plus backward-compatible alias `evaluation_summary -> model_evaluation`.
- `backend/app/services/report_studio/collector.py`: Automatically queries persisted SQLAlchemy records (`Dataset`, `DatasetVersion`, `ModelRecord`, `Prediction`, `TrainingJob`, `ImageAnalysis`, `BatchImageExperiment`), storage batch SHAP JSONs, and `saved_models/ablation_results.json`. Never fabricates missing metrics and explicitly flags synthetic vs. real datasets.
- `backend/app/services/report_studio/charts.py`: Generates high-DPI Matplotlib PNG charts (`model_comparison`, `prediction_distribution`, `shap_importance`, `haka_curve`) from actual persisted metrics and attaches saved Grad-CAM overlays from storage.
- `backend/app/services/report_studio/generator.py`: Builds a canonical Report Intermediate Representation (Report IR) and renders Markdown (`.md`), storing both `_report.md` and `_ir.json` in object storage alongside `Report` metadata in the database.
- `backend/app/services/report_studio/exporters.py`:
  - **PDF (`reportlab`):** Multi-page PDF with cover page, running header, page numbers, styled tables, provenance badges, and embedded charts/Grad-CAM PNGs.
  - **DOCX (`python-docx`):** Structured Word document with cover page, headings, formatted tables, and embedded charts/Grad-CAM PNGs.
  - **Markdown (`.md`) & CSV (`.csv`):** Structured tables and model evaluation exports.
- `backend/app/services/report_service.py`: Delegates `generate_evaluation_report(...)` to `generate_studio_report(...)` to avoid duplicate logic.
- `backend/app/api/v1/reports.py`: Adds `/categories`, `/generate-async`, `/jobs/{job_id}`, `/charts/{chart_slug}`, search/filter parameters on `GET /reports`, and unified `format=pdf|docx|md|csv` (with `output_format` alias).

### Frontend Studio (`frontend/src/pages/ReportsPage.tsx`)
- Live source data inventory cards.
- One-Click **Complete RoadSafe AI System Report** button + 11-category selector + optional dataset scope.
- Async generation progress bar + searchable/filterable report history.
- Inline Markdown preview + authenticated chart image previews + authenticated `.pdf`, `.docx`, `.md`, and `.csv` downloads (`downloadAuthenticatedFile` in `frontend/src/lib/api.ts`).

# RoadSafe AI changes

## Pre-Deployment & Release Preparation (Phases 14–16 & Final Audit)

- Added database-level single-active-model uniqueness (`0002_model_active_unique_index`, `uq_models_active_per_type`) and concurrent activation hardening.
- Consolidated all verified academic assets, figures, and PDF manuscript into `research/ieee-paper/`.
- Added `.env.production.example`, `.dockerignore`, and container-networked defaults in `docker-compose.yml` and `Dockerfile.backend`.
- Added 401 refresh-token retry to `fetchAuthenticatedBlob` in `frontend/src/lib/api.ts` and updated `docs/OPERATIONS_BACKUP_RECOVERY.md` and `documentation/deployment.md`.

## Corrective release

- Added separate Model Training, Model Registry and Model Comparison routes.
- Added pre-queue label and split validation, train/validation/test class counts, and common predictors for compatible CSVs.
- Added focal loss, balanced sampling, HAKA ablations and validation-only learning-rate search.
- Added upload inspection, mapping controls, checkpoint compatibility verification, class-wise SHAP summaries and resumable batches.
- Added multi-ZIP image training controls, independent close-up damage scoring, and damage Grad-CAM history.

## Previous upgrade

- Added mapped CSV uploads and multi-source HAKA and benchmark training. An independent mapped source can be selected for external evaluation.
- Added explicit model activation and rollback, model-aware manual prediction, and background CSV inference with persisted all-row results.
- Added probability-space class-wise Kernel SHAP with signed grouped attributions, additivity checks, explanations and downloadable results.
- Added a separate multi-vehicle ResNet18 visible-damage workflow and training on admin-supplied ZIPs.
- Registered the bundled legacy road checkpoint and trained the missing accident scene checkpoint on the original bundled images. Existing trained tabular files and dataset records were retained.
- Persisted administrator experiment defaults and expanded experiment history and evaluation provenance.

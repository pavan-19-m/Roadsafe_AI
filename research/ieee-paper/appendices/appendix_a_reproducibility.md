# Appendix A — Reproducibility & Artifact Preservation

- **HAKA v3 Split Hashes (`bundled_runtime/model_registry.json`):** `stratified_70_15_15`, `random_seed=42`, train/val/test row index SHA-256 hashes recorded (`2,800 / 600 / 600` rows, `38` preprocessed features).
- **Preserved Checkpoints:** All 21 `.pt` and `.joblib` artifacts in `saved_models/`, `bundled_runtime/artifacts/`, and `storage_objects/artifacts/` remain unmodified and SHA-256 verified.
- **Software Stack:** Python 3.12+/3.14.7, FastAPI 0.165.0, PyTorch 2.15.0, TorchVision 0.29.2, scikit-learn 1.9.1, SHAP 0.54.1, ReportLab 5.1.3, python-docx 1.2.0, React 19, TypeScript 5.7.3.

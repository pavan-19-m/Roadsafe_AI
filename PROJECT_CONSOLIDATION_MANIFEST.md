# RoadSafe AI Next — Three-Folder Project Consolidation Manifest

- **Folder 1 (Original D: Drive Baseline, Preserved Untouched):** `D:\RoadSafe-AI-upgrade-roadsafe-final`
- **Folder 2 (C: Desktop Upgraded Baseline, Preserved Untouched):** `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final`
- **Folder 3 (Final Consolidated Destination):** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`

---

## 1. Three-Folder Consolidation Summary

Across **638** unique inspected paths (excluding `.git/`, `.venv/`, `node_modules/`, `__pycache__/`, `.pytest_cache/`, `frontend/dist/`, `storage_objects/`):
- **387 files:** Identical across all 3 folders (core v2 backend/frontend, 8 `saved_models/`, 32 `bundled_runtime/`, `rta_dataset_raw.csv`, `indian_roads_dataset.csv`, image datasets, Dockerfiles).
- **12 files:** Identical in `RoadSafe-AI-Next` and C: Desktop baseline (absent in D:).
- **67 files:** Newer / modified in `RoadSafe-AI-Next` (Report Studio, UI/UX overhaul, Batch SHAP recovery, Model Registry version management, Alembic `0002`, `data/roadsafe_v2.db`, `.gitignore`, `README.md`, `requirements.txt`, `frontend/package.json`).
- **108 files:** Unique to `RoadSafe-AI-Next` (50 `docs/` files, structured `research/ieee-paper/` sections & evidence, Phase 14/15 tests, Phase 8–16 & consolidation reports).
- **5 missing academic assets copied & SHA-256 verified** from `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final\research\ieee-paper\` into `RoadSafe-AI-Next\research\ieee-paper\`:
  - `manuscript/RoadSafe_AI_Research_Paper.pdf` (`5,482,037` B)
  - `figures/fig3_tabular_benchmark_rta.png` (`118,887` B)
  - `figures/fig4_confusion_matrices.png` (`162,696` B)
  - `figures/fig5_shap_global_haka_v3.png` (`108,638` B)
  - `figures/fig6_gradcam_vision_showcase.png` (`2,300,568` B)

---

## 2. Files Intentionally Excluded (Present in D: and/or C-Old Only)

| Category | Count | Source Folder(s) | Reason for Exclusion from `RoadSafe-AI-Next` |
| :--- | :---: | :--- | :--- |
| Legacy v1 Backend & `train_all.py` / `test_pipeline.py` | 16 | D: & C-Old | Intentionally retired in Phase 1 (`backend/models/image_cnn.py` retained for v2 compatibility). |
| Orphaned Scene-Training / Notice Modules (`scene_training.py`, `scene_archive.py`, `scene_training_service.py`, `SceneTraining.tsx`, `LargeDatasetNotice.tsx`, `batchJobSession.ts`, 4 related tests) | 11 | D: only | Inspected in D: and confirmed **not wired** into `router.py`, `ImagesPage.tsx`, or `BatchPredictionPage.tsx`; superseded by v2 `ImagesPage` / `DamageSeverity` / `BatchPrediction` workflows. |
| Historical Phase 0 `audit/*.md` | 10 | C-Old only | Historical Phase 0 planning docs; superseded by Phases 1–16 & consolidation reports. |
| Historical D: `documentation/RoadSafe-AI-*-Verification.md` | 6 | D: only | Historical Dec 18 verification logs superseded by `RoadSafe-AI-Next` Phases 1–16 verification reports. |
| Raw Training ZIPs & `unseen_image_1/` (15 JPGs + ZIP) | 18 | D: only | `Vehicle_Severity_Training.zip` (`14.24 MB`) is already bundled in `bundled_runtime/datasets/vehicle-damage/82450aca64b046deb64e8e66a3f0d56a.zip`; `Accident_Scene_Training.zip` (`2.52 MB`) and `unseen_image_1/` are preserved on D: without bloating the Git repo. |
| Alternate LaTeX Source (`main.tex` 33.5 KB, `references.bib` 5.2 KB) | 2 | C-Old only | Preserved in C-Old to avoid overwriting `RoadSafe-AI-Next/research/ieee-paper/manuscript/main.tex` (`17.7 KB`) or `references/references.bib` (`3.5 KB`). |
| Compiled PDF (already copied) | 1 | C-Old only | Copied into `RoadSafe-AI-Next/research/ieee-paper/manuscript/RoadSafe_AI_Research_Paper.pdf` (SHA-256 verified). |

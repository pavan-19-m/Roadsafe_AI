# Known Limitations — RoadSafe-AI-Next

1. **Docker & Containerized Stack (`BLOCKED` on host):** Docker is not installed on this Windows host, so `docker-compose.yml` (PostgreSQL 16, Redis 7, MinIO, Celery worker) has not been executed live here.
2. **IEEE PDF Compilation (`BLOCKED` on host):** `research/ieee-paper/manuscript/main.tex` and `main.docx` are complete, but no TeX compiler (`pdflatex`, `tectonic`, `xelatex`) or LibreOffice (`soffice`) is installed on this host to compile `main.pdf`.
3. **Quarantined Image Datasets:** `data/images/train/` (Plain vs Pothole) and `Vehicle_Severity_Training.zip` lack documented external upstream licensing and remain quarantined from new training.
4. **Synthetic vs Real-World Tabular Scope:** Bundled Bengaluru tabular datasets (`is_synthetic = 1`) are synthetic; `data/rta_dataset_raw.csv` (12,316 rows) is real Addis Ababa RTA data. No independent real-world Indian road validation dataset is bundled.
5. **Local DB Active Versions:** In `data/roadsafe_v2.db`, `logistic_regression` `v3` and `vehicle_damage_resnet18` `v2` (6-sample fixture model) are currently `ACTIVE`; administrators can switch back to `logistic_regression` `v2` / `vehicle_damage_resnet18` `v1` via `/models/registry` and `/images` if desired.
6. **Historical Failed `batch_shap` Jobs:** 5 legacy `batch_shap` jobs remain preserved as `FAILED` until an authorized user maps their CSV columns and resumes them via `/experiments`.

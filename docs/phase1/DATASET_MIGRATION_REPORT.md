# Dataset Migration Report — RoadSafe-AI-Next

All datasets were copied to `RoadSafe-AI-Next` with SHA-256 checksums verified (`0` mismatches). No datasets were modified, replaced, or newly generated.

| Dataset | Classification | Geographic Provenance | Action / Status in `RoadSafe-AI-Next` |
|---|---|---|---|
| `data/rta_dataset_raw.csv` (12,316 × 32) | **Real** | Addis Ababa, Ethiopia (Addis Ababa RTA) | Preserved with correct Addis Ababa provenance (never labeled Indian/Bengaluru). |
| `data/accident_scene_images/` (120 `.jpg`) | **Real** | HuggingFace `hiennguyen9874/traffic-accident-detection` | Preserved for Accident Scene CNN. |
| `data/indian_roads_dataset.csv` & `storage_objects/datasets/247aa2fb0c57_indian_roads_dataset_utf8.csv` (20,000 × 24) | **Synthetic** | Simulated Indian cities | Preserved; DB `is_synthetic` corrected to `1`. Never classified as real Indian data. |
| `storage_objects/datasets/.../Bengaluru_SYNTHETIC_Training_01..08.csv` (8 × 500 rows) & `inference/*.csv` | **Synthetic** | Simulated Bengaluru, India | Preserved; DB `is_synthetic` corrected to `1`. |
| `data/images/train/` (`Plain`: 60, `Pothole`: 52) | **Unverified / Quarantined** | Unknown (no cited source or license) | Quarantined; do not use for new model training until licensing/source is resolved. |
| `storage_objects/datasets/vehicle-damage/82450aca64b046deb64e8e66a3f0d56a.zip` (1,620 images) | **Unverified Source / Quarantined** | Unknown external source/license in DB | Quarantined; do not use for new model training until licensing/source is resolved. |

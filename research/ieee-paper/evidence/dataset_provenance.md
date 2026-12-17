# Dataset Provenance Evidence

Source: `docs/phase1/DATASET_MIGRATION_REPORT.md` & `data/roadsafe_v2.db`.

1. **Addis Ababa RTA (`data/rta_dataset_raw.csv`):** **Real** dataset; 12,316 rows × 32 columns; Addis Ababa, Ethiopia; Minor 84.56%, Serious 14.15%, Fatal 1.28%. Never described as Indian or Bengaluru data.
2. **Accident Scene Images (`data/accident_scene_images/`):** **Real** dataset; 120 `.jpg` images (60 `Accident`, 60 `Non_Accident`) from HuggingFace `hiennguyen9874/traffic-accident-detection`.
3. **Synthetic Indian & Bengaluru Tabular Datasets (`indian_roads_dataset.csv`, `indian_roads_dataset_utf8.csv`, `Bengaluru_SYNTHETIC_Training_01..08.csv`):** **Synthetic** (`is_synthetic = 1` in `data/roadsafe_v2.db`); used strictly for pipeline verification, never for real-world Indian road safety claims.
4. **Quarantined Image Datasets (`data/images/train/` [112 images] & `Vehicle_Severity_Training.zip` [1,620 images]):** Unresolved external licensing/source metadata; preserved read-only and excluded from new training.

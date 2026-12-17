# VI. Experimental Setup

All experiments preserve strict provenance separation:
1. **Real-World Tabular Benchmark (Addis Ababa RTA):** `data/rta_dataset_raw.csv` contains 12,316 records (32 columns) from Addis Ababa, Ethiopia, with severe class imbalance: Minor $84.56\%$, Serious $14.15\%$, Fatal $1.28\%$. Records are split 70/15/15 stratified (Train 8,620 / Val 1,848 / Test 1,848, `random_seed=42`).
2. **Synthetic Tabular Stress-Tests (Pipeline Verification Only):**
   - *Synthetic Indian Roads* (`indian_roads_dataset_utf8.csv`, 20,000 rows; test $N=3,000$): Uniformly generated synthetic data (`max MI = 0.0106`), flagged `is_synthetic = 1`.
   - *Synthetic Bengaluru* (`Bengaluru_SYNTHETIC_Training_01..08.csv`, 4,000 rows; 70/15/15 split, test $N=600$, `random_seed=42`), flagged `is_synthetic = 1`.
3. **Computer Vision Datasets:**
   - *Accident Scene Images* (`data/accident_scene_images/`, 120 `.jpg` images: 60 Accident / 60 Non_Accident; 84 Train / 11 Val / 25 Test).
   - *Road Surface Images* (`data/images/train/`, 112 images: 60 Plain / 52 Pothole; 78 Train / 17 Val / 17 Test). *External source/license undocumented; quarantined from new training.*
   - *Vehicle Damage Images* (`Vehicle_Severity_Training.zip`, 1,620 images: 1,372 Train / 248 Validation across Minor, Moderate, Severe; no separate test split). *External source/license undocumented; quarantined from new training.*

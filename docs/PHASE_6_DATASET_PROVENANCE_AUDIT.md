# Phase 6 Dataset Provenance & Licensing Audit — RoadSafe-AI-Next

| Dataset | Type | Provenance & Geography | Licensing Status | Suitability & Limitations |
|---|---|---|---|---|
| `data/rta_dataset_raw.csv` (12,316 × 32) | **Real / Non-Synthetic** | Addis Ababa RTA, Ethiopia (Minor 84.56%, Serious 14.15%, Fatal 1.28%) | Public research dataset (no separate license file bundled) | Valid real-world benchmark (`N_test=1,848`); severe Fatal sparsity (23 test samples). Never labeled Indian/Bengaluru. |
| `data/accident_scene_images/` (120 `.jpg`) | **Real / Non-Synthetic** | HuggingFace `hiennguyen9874/traffic-accident-detection` | Documented in `dataset_documentation.md` | Small test split (`N_test=25`); validates scene classification & Grad-CAM. |
| `indian_roads_dataset.csv` / `..._utf8.csv` (20,000 × 24) | **SYNTHETIC** (`is_synthetic=1`) | Internally generated synthetic data (`max MI = 0.0106`) | Internal | **Pipeline testing only.** Does not represent real Indian roads. |
| `Bengaluru_SYNTHETIC_Training_01..08.csv` & `inference/*.csv` | **SYNTHETIC** (`is_synthetic=1`) | Internally generated synthetic Bengaluru data | Internal | **Pipeline testing only.** |
| `data/images/train/` (112 images) | **Quarantined** | Undocumented external source | **Unresolved** | Excluded from new training. |
| `Vehicle_Severity_Training.zip` (1,620 images) | **Quarantined** | Undocumented external source in DB | **Unresolved** | Excluded from new training; validation split only (`N_val=248`), no independent test split. |

**Independent Real-World Evaluation Limitation:** No independent real-world Indian road accident dataset exists in the repository; therefore, no claims of real-world Indian road generalization are made.

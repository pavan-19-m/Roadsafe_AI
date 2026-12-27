# Model Registry Final Decision Report — RoadSafe-AI-Next

**Inspection Mode:** Read-Only (zero active states changed, zero models retrained, zero checkpoints modified)  
**Branch:** `feat/phase-12-technical-completion`

---

## 1. Model 1: Logistic Regression (`v2` vs `v3`)

### Evidence Comparison
| Field | `logistic_regression` `v2` | `logistic_regression` `v3` |
|---|---|---|
| **Record ID** | `011c979a-1256-4ece-afbd-6313932d10be` | `6734327e-14b8-422e-8348-c8d7e4c77aa9` |
| **Current Status** | `INACTIVE` | `ACTIVE` |
| **Created** | `2026-12-09 06:22:33` | `2026-12-17 18:06:13` |
| **Checkpoint** | `artifacts/models/logistic_regression_v2_57e8252e.joblib` (`sha256: 2ebed80c7705...`) | `artifacts/models/logistic_regression_v3_cb866b7a.joblib` (`sha256: ae884670ffee...`) |
| **Training Dataset** | `indian_roads_dataset_utf8.csv` (`synthetic=True`, `20,000` rows) | `Fixture 0..9` (`synthetic=True`, `60` rows each; `420/90/90` split) + `external` (`60` rows) |
| **Input Schema** | **16 raw columns** (`latitude`, `longitude`, `hour`, `day_of_week`, `lanes`, `traffic_signal`, `temperature`, `vehicles_involved`, `is_peak_hour`, `city`, `state`, `road_type`, `weather`, `visibility`, `traffic_density`, `festival`) | **2 raw columns** (`speed_kmh`, `surface`) |
| **Class Mapping** | `[0, 1, 2]` (`Minor`, `Serious`, `Fatal`) | `[0, 1, 2]` (`Minor`, `Serious`, `Fatal`) |
| **Recorded Metrics** | `accuracy: 0.3067`, `macro_f1: 0.2891`, `val_macro_f1: 0.3125` (`test_samples: 3,000`) | `accuracy: 0.2444`, `macro_f1: 0.2384` (`test_samples: 90`); external `macro_f1: 0.1667` (predicts `Fatal` for all 60 rows) |

### Compatibility & Comparability Findings
- **Preprocessing & Checkpoint Integrity:** Both checkpoints load cleanly via `load_registered_model_and_preprocessor()`.
- **Metric Comparability:** **Not comparable** — `v2` was trained and tested on the 20,000-row 16-feature synthetic schema (`3,000` test samples), whereas `v3` was created during a `test_upgrade.py` fixture run on 2 features (`speed_kmh`, `surface`).
- **API & Frontend Compatibility:** `PredictionPage.tsx` fetches `GET /api/v1/predictions/schema/{modelId}` dynamically, so `v2` **fully supports** the current prediction API, SHAP explainability, and frontend, and matches the exact 16-feature schema used by `HAKA v2`, `Gradient Boosting v2`, and `Standalone KAN v2`. Switching from `v3` to `v2` will **not** break existing workflows; instead, it eliminates the schema mismatch with `v3`.

### Recommendation for Model 1
- **Recommended Active Version:** **`logistic_regression` `v2`** (deactivate `v3`).

---

## 2. Model 2: Vehicle Damage ResNet18 (`v1` vs `v2`)

### Evidence Comparison
| Field | `vehicle_damage_resnet18` `v1` | `vehicle_damage_resnet18` `v2` |
|---|---|---|
| **Record ID** | `2b2e13ad-89c3-4819-8b87-debd42cefd27` | `bc4bb5ef-abc0-46cc-bd4f-3b0d1cef840e` |
| **Current Status** | `INACTIVE` | `ACTIVE` |
| **Created** | `2026-12-11 06:23:01` | `2026-12-17 18:06:15` |
| **Checkpoint** | `artifacts/models/vehicle_damage_resnet18_d96ce731-fe50-45c7-a27e-2bccb3199758.pt` (`sha256: 59813e55d046...`) | `artifacts/models/vehicle_damage_resnet18_f628391b-deaa-4978-aa8f-14c07af0a1d3.pt` (`sha256: 1cd6ba0da3a8...`) |
| **Training Source** | `Vehicle_Severity_Training.zip` (`30` epochs; `1,372` train, `248` val) | `fixture-a.zip, fixture-b.zip` (`1` epoch; `24` train, `6` val) |
| **Classes & Prep** | `['Minor', 'Moderate', 'Severe']`, `resnet18-imagenet-224-v1` | `['Minor', 'Moderate', 'Severe']`, `resnet18-imagenet-224-v1` |
| **State Dict Load** | `OK` (`build_accident_resnet18(3, pretrained=False)`) | `OK` (`build_accident_resnet18(3, pretrained=False)`) |
| **Recorded Metrics** | `accuracy: 0.6734`, `macro_f1: 0.6736` (`248` val samples) | `accuracy: 0.3333`, `macro_f1: 0.1667` (`6` val samples; predicts `Minor` for all 6) |

### Provenance, Licensing & Suitability Findings
- **Dataset Licensing (`Cannot Be Verified Locally`):** `Vehicle_Severity_Training.zip` has **unresolved external upstream licensing** and lacks same-event grouping provenance (noted in `TrainingJob` limitations: *"Same-event grouping requires known event provenance."*).
- **Metric Comparability:** **Not comparable** (`30`-epoch `1,372/248` training run vs `1`-epoch `24/6` test fixture).
- **Suitability:** `v1` is technically compatible with `/api/v1/images/severity/predict` and Grad-CAM and is vastly stronger than `v2` (`0.6736` vs `0.1667` macro-F1), while `v2` is a collapsed 6-sample fixture model.

### Recommendation for Model 2
- **Recommended Active Version:** **`vehicle_damage_resnet18` `v1`** (deactivate `v2`), **with explicit disclosure** of the unresolved external license of `Vehicle_Severity_Training.zip` and development-validation-only scope. *(Alternatively, if strict licensed-only activation is required, deactivate `v2` and leave `vehicle_damage_resnet18` without an active version rather than keeping the 6-sample `v2` fixture active.)*

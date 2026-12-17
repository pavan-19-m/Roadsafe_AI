# Phase 5 Model Validation Report — RoadSafe-AI-Next

All checkpoints were loaded read-only from a disposable copy of `storage_objects/` without retraining, modifying, or overwriting any model weights.

| Model | Artifact Status | Output Shape & Class Mapping | Measured Inference Latency |
|---|---|---|---|
| **Proposed HAKA** (`v1` active) | Preserved & Loaded | `(1, 3)` -> `Minor, Serious, Fatal` (`sum = 1.0`) | `247.06 ms` |
| **Standalone KAN** (`v1` active) | Preserved & Loaded | `(1, 3)` -> `Minor, Serious, Fatal` (`sum = 1.0`) | `66.80 ms` |
| **Logistic Regression** (`v1` active) | Preserved & Loaded | `(1, 3)` -> `Minor, Serious, Fatal` (`sum = 1.0`) | `36.65 ms` |
| **HistGradientBoosting** (`v1` active) | Preserved & Loaded | `(1, 3)` -> `Minor, Serious, Fatal` (`sum = 1.0`) | `74.85 ms` |
| **Accident Scene CNN** (`ResNet18`) | Preserved & Loaded | `Accident` / `Non_Accident` + `layer4[-1]` Grad-CAM | `725.24 ms` |
| **Road Hazard CNN** (`RoadHazardCNN`) | Preserved & Loaded | `Plain` / `Pothole` + `conv4` Grad-CAM | `166.00 ms` |
| **Vehicle Damage ResNet18** | Preserved & Loaded | `Minor` / `Moderate` / `Severe` + `layer4[-1]` Grad-CAM | `690.82 ms` |
| **FasterRCNN-ResNet50-FPN-v2** | COCO 2017 Pretrained | Dict with `detections` (threshold `0.55`) | `7380.52 ms` |

*Note: Latencies include model/preprocessor load + single-sample CPU inference during `test_stage_c_all_preserved_models_inference_and_error_handling`. Random Forest is not part of the required model suite.*

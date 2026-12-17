# Phase 5 Explainability Validation — RoadSafe-AI-Next

1. **SHAP Global & Local (`backend/app/ml/shap_explainer.py`):**
   - Verified `compute_global_shap` across `logistic_regression` (`LinearExplainer`), `gradient_boosting` (`TreeExplainer`/Kernel), and `haka` (`KernelExplainer`).
   - Verified `compute_local_shap` probability-space `KernelExplainer` on all three models with strict additivity residual check `|sum(SHAP) + base - f(x)| <= 1e-4` passing.
   - Verified `POST /api/v1/explanations/shap` returning `200 OK` during live browser walkthrough.
2. **SHAP 8-Section Reasoning (`shap_reasoning_service.py`):**
   - Verified `build_shap_reasoning_report` generates sections `A` through `H` grounded in `loc["contributions"]` without causal overclaiming.
3. **Grad-CAM & Structured Vision Report (`gradcam.py`, `structured_report_service.py`):**
   - Verified `run_gradcam_inference` on `AccidentSceneCNN` (`layer4[-1]`), `RoadHazardCNN` (`conv4`), and `vehicle_damage_resnet18` (`layer4[-1]`) produces valid `%PNG` heatmap and overlay bytes.
   - Verified `build_structured_image_report` generates sections `A` through `F` marking unsupported attributes `UNABLE`.

# Explainability Evidence

- **Tabular SHAP (`backend/app/ml/shap_explainer.py`, `backend/app/services/shap_reasoning_service.py`):**
  - Global SHAP uses `LinearExplainer` (LR), `TreeExplainer` with Kernel fallback (HistGBM), and `KernelExplainer` (KAN/HAKA).
  - Local and batch SHAP use probability-space `KernelExplainer` (up to 12 background rows), group one-hot/cyclical features back to raw features, and enforce an additivity residual guard `|sum(SHAP) + base - f(x)| <= 1e-4`.
  - `build_shap_reasoning_report` produces an 8-section (A–H) explanation explicitly avoiding causal claims.
- **Visual Grad-CAM (`backend/app/ml/gradcam.py`, `backend/app/services/structured_report_service.py`):**
  - Computes gradient-weighted class activation maps on `layer4[-1]` (ResNet18) and `conv4` (RoadHazardCNN), producing heatmaps and overlays.
  - `build_structured_image_report` produces a 6-section (A–F) report grounded in CNN, Grad-CAM, and Faster R-CNN outputs, marking unsupported forensic attributes (e.g., helmet/seatbelt compliance) as `UNABLE`.

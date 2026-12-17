# VIII. Explainability Analysis

## A. Tabular SHAP Attribution & Additivity Guard
Global feature importance uses `LinearExplainer` for Logistic Regression, `TreeExplainer` (with Kernel fallback) for HistGradientBoosting, and `KernelExplainer` for KAN and HAKA. Local and batch explanations compute probability-space `KernelExplainer` values (up to 12 background samples), aggregate one-hot and cyclical derived features back to raw input features, and enforce an explicit additivity residual check:
$$|\sum_j \phi_j(x) + \mathbb{E}[f(X)] - f(x)| \le 10^{-4}$$
`shap_reasoning_service.py` translates these attributions into an 8-section (A–H) human-readable report that explicitly avoids causal overclaiming.

## B. Visual Grad-CAM & Grounded Forensic Reporting
Grad-CAM extracts gradient-weighted activations from `layer4[-1]` in ResNet18 models and `conv4` in `RoadHazardCNN`, producing normalized heatmaps and overlays. `structured_report_service.py` combines CNN probabilities, Grad-CAM localization, and Faster R-CNN detections into a 6-section (A–F) structured report, explicitly marking unsupported attributes (e.g., helmet/seatbelt usage or causal fault) as `UNABLE`.

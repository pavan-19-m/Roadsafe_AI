# Model Inventory Evidence

Source: `bundled_runtime/model_registry.json`, `backend/app/ml/`, `documentation/model_evaluation.md`.

- **Tabular Required Suite (Random Forest excluded):**
  1. **Proposed HAKA (`HAKAModel`):** `Autoencoder` (`D -> 16`) + `LatentFeatureAttention` (`softmax(QK^T / sqrt(8))` + projection + sigmoid gate) + 2x `KANLinear` (Cox-de Boor B-splines, `grid_size=5`) + `LayerNorm` + classifier. Joint Cross-Entropy + MSE reconstruction loss (`16,610` parameters in HAKA v3).
  2. **Standalone KAN (`StandaloneKAN`):** Multi-layer `KANLinear` B-spline network without Autoencoder or Attention.
  3. **Gradient Boosting:** `HistGradientBoostingClassifier` (`class_weight="balanced"`).
  4. **Logistic Regression:** Multiclass `LogisticRegression` (`class_weight="balanced"`).
- **Computer Vision Suite:**
  1. **Accident Scene CNN (`AccidentSceneCNN`):** `ResNet18` binary (`Accident` vs `Non_Accident`), Grad-CAM on `layer4[-1]`.
  2. **Road Hazard CNN (`RoadHazardCNN`):** 4-layer Conv2d + BatchNorm + Global Average Pooling (`Plain` vs `Pothole`), Grad-CAM on `conv4`.
  3. **Vehicle Damage Severity (`vehicle_damage_resnet18`):** `ResNet18` 3-class (`Minor`, `Moderate`, `Severe`), Grad-CAM on `layer4[-1]`.
  4. **Object Detection:** COCO-pretrained `FasterRCNN-ResNet50-FPN-V2` (score threshold `0.55`, IoU vehicle deduplication `0.45`).

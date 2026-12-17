# Report Data Source Mapping — RoadSafe AI Next

| Report Category (`id`) | DB & Storage Sources Collected | Charts / Visual Evidence |
|---|---|---|
| `complete_system` | `datasets`, `dataset_versions`, `models`, `predictions` (with SHAP), `training_jobs`, `batch_image_experiments`, `image_analyses`, `reports/batch/*.json`, `ablation_results.json` | `model_comparison`, `prediction_distribution`, `shap_importance`, `haka_curve`, Grad-CAM overlays |
| `accident_analysis` | `datasets`, `predictions`, `image_analyses` | `prediction_distribution`, `shap_importance`, Grad-CAM overlays |
| `severity_prediction` | `models`, `predictions`, `training_jobs` (`batch_shap`) | `model_comparison`, `prediction_distribution`, `shap_importance` |
| `dataset_analysis` | `datasets` (`is_synthetic`, `row_count`, `column_count`, `file_hash`), `dataset_versions` | Provenance & schema tables |
| `model_evaluation` (alias `evaluation_summary`) | `models` (`metrics`, `status`), `datasets`, `ablation_results.json` | `model_comparison` |
| `haka_analysis` | `models` (HAKA/KAN), `training_jobs` (`epoch_history`), `ablation_results.json` | `model_comparison`, `haka_curve` |
| `shap_explainability` | `predictions` (`explanation_data`), `models`, `training_jobs` (`batch_shap`) | `shap_importance` |
| `gradcam_analysis` | `image_analyses` (`gradcam_overlay_path`, `object_detections`, `target_layer`), `models` | Saved Grad-CAM overlay PNGs |
| `road_hazard` | `image_analyses` (road/hazard tasks), `models` (`road_hazard_cnn`) | Saved Road Hazard Grad-CAM PNGs |
| `vehicle_damage` | `image_analyses` (damage tasks), `models` (`vehicle_damage_resnet18`), `training_jobs` | Saved Vehicle Damage Grad-CAM PNGs |
| `experiment_evaluation` | `training_jobs`, `batch_image_experiments`, `models` | `haka_curve` |

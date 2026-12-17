# Phase 6 Model Version Audit — RoadSafe-AI-Next

## 1. Root Cause of Phase 5 `v1` vs. `v2` Discrepancy

1. **Database State (`data/roadsafe_v2.db`, `models` table):** Both `v1` and `v2` of `haka`, `standalone_kan`, `logistic_regression`, and `gradient_boosting` carry `status = 'ACTIVE'`.
2. **Production Selection (`backend/app/services/model_service.py:61-72`):** `resolve_model_record(...)` filters `ModelRecord.status == "ACTIVE"` and orders by `ModelRecord.version.desc()`, **consistently selecting `v2`** in production APIs (confirmed in live browser logs: `GET /api/v1/predictions/schema/6ded764a-f880-4d95-b970-f100ed085ae0`, which is `Proposed HAKA v2`).
3. **Phase 5 Test Harness:** `tests/test_phase5_integration.py` previously queried `db.query(ModelRecord).all()` without `order_by(version.desc())`, picking the first SQLite row (`v1`). This was updated in Phase 6 to call `resolve_model_record(db, model_type=mtype)` directly, confirming `v2` inference and preprocessor compatibility.

---

## 2. Verified Active & Inactive Model Inventory (`data/roadsafe_v2.db`)

| Model Name | Type | Ver. | Status | Checkpoint Path | Preprocessor Path | Production Selected? |
|---|---|---:|---|---|---|---|
| **Proposed HAKA** | `haka` | 2 | `ACTIVE` | `artifacts/models/haka_v2_f527275e.pt` | `3c17b7c2-..._preprocessor.joblib` | **Yes (Default)** |
| **Proposed HAKA** | `haka` | 1 | `ACTIVE` | `artifacts/models/haka_v1_81d10125.pt` | `1c2bbdb1-..._preprocessor.joblib` | Legacy active |
| **Proposed HAKA** | `haka` | 3 | `INACTIVE` | `artifacts/models/haka_v3_98b8b11e.pt` | `febf025b-..._preprocessor.joblib` | No (Bengaluru synth) |
| **Standalone KAN** | `standalone_kan` | 2 | `ACTIVE` | `artifacts/models/standalone_kan_v2_62651eef.pt` | `3c17b7c2-..._preprocessor.joblib` | **Yes (Default)** |
| **Standalone KAN** | `standalone_kan` | 1 | `ACTIVE` | `artifacts/models/standalone_kan_v1_9115b71a.pt` | `1c2bbdb1-..._preprocessor.joblib` | Legacy active |
| **Gradient Boosting** | `gradient_boosting` | 2 | `ACTIVE` | `artifacts/models/gradient_boosting_v2_fd1e06ff.joblib` | `3c17b7c2-..._preprocessor.joblib` | **Yes (Default)** |
| **Gradient Boosting** | `gradient_boosting` | 1 | `ACTIVE` | `artifacts/models/gradient_boosting_v1_83d165ce.joblib` | `1c2bbdb1-..._preprocessor.joblib` | Legacy active |
| **Logistic Regression** | `logistic_regression` | 2 | `ACTIVE` | `artifacts/models/logistic_regression_v2_57e8252e.joblib` | `3c17b7c2-..._preprocessor.joblib` | **Yes (Default)** |
| **Logistic Regression** | `logistic_regression` | 1 | `ACTIVE` | `artifacts/models/logistic_regression_v1_6ee0c928.joblib` | `1c2bbdb1-..._preprocessor.joblib` | Legacy active |
| **Accident Scene CNN** | `accident_scene_cnn` | 1 | `ACTIVE` | `artifacts/models/accident_scene_cnn_v1_76a751cd.pt` | Embedded transforms | **Yes (Default)** |
| **Road Hazard CNN** | `road_hazard_cnn` | 1 | `ACTIVE` | `artifacts/models/road_legacy_8f6e3173...pt` | Embedded 128x128 RGB | **Yes (Default)** |
| **Vehicle Damage ResNet18** | `vehicle_damage_resnet18` | 1 | `ACTIVE` | `artifacts/models/vehicle_damage_resnet18_d96ce731-...pt` | Embedded transforms | **Yes (Default)** |

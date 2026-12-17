# Migration Manifest — RoadSafe-AI-Next

- **Source Workspace:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final`
- **Destination Repository:** `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next`
- **Available Disk Space (C:\ before copy):** `18,377,375,744` bytes (~17.12 GiB free)
- **Excluded Directories During Copy:** `.venv`, `node_modules`, `__pycache__`, `.pytest_cache`, `.git`, `audit`
- **Total Files Copied:** `543`
- **Important Artifacts Verified (SHA-256):** `285 / 285` (`0` mismatches)
- **Original Workspace Integrity:** Original `data/roadsafe_v2.db` SHA-256 verified unchanged before and after Phase 1 (`3be44d6855a2d5df821089cb780cbe032d38d32bf6e4010d65c31966263e9ee2`).

## Removed Dead Legacy v1 Files (New Repo Only)

- `train_all.py`
- `backend/main.py`, `backend/database.py`, `backend/data_processing.py`, `backend/evaluation.py`, `backend/explainability.py`, `backend/gradcam.py`, `backend/image_processing.py`, `backend/location_analysis.py`, `backend/training.py`
- `backend/models/attention.py`, `backend/models/autoencoder.py`, `backend/models/haka.py`, `backend/models/kan.py`, `backend/models/tabular_models.py`
- `tests/test_pipeline.py` (tested only removed v1 modules)

**Retained Legacy Dependency:** `backend/models/image_cnn.py` (`RoadHazardCNN`) — actively imported by `backend/app/api/v1/models.py` and `backend/app/services/image_service.py`.

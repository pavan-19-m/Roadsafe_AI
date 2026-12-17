# Database Migration Report — RoadSafe-AI-Next

- **Alembic Baseline Created:** `backend/alembic/versions/0001_baseline.py` (12 tables + all indexes & unique constraints).
- **`alembic.ini` Fix:** Added missing `qualname = sqlalchemy.engine` and `qualname = alembic` under `[logger_sqlalchemy]` and `[logger_alembic]`.
- **Disposable Empty DB Test:** `alembic upgrade head` created all 12 tables + `alembic_version`; `alembic downgrade base` cleanly dropped all 12 tables.
- **Disposable Copy Test & Production Copy Stamp:** Stamped `RoadSafe-AI-Next/data/roadsafe_v2.db` at `0001_baseline`.
- **Original DB Untouched:** `RoadSafe-AI-upgrade-roadsafe-final/data/roadsafe_v2.db` SHA-256 unchanged (`3be44d6855a2d5df821089cb780cbe032d38d32bf6e4010d65c31966263e9ee2`).

## Row Counts Before & After (`RoadSafe-AI-Next/data/roadsafe_v2.db`)

| Table | Before | After |
|---|---:|---:|
| `users` | 3 | 3 |
| `refresh_tokens` | 7 | 7 |
| `password_reset_tokens` | 0 | 0 |
| `datasets` | 9 | 9 |
| `dataset_versions` | 9 | 9 |
| `training_jobs` | 6 | 6 |
| `models` | 12 | 12 |
| `predictions` | 2 | 2 |
| `image_analyses` | 1 | 1 |
| `batch_image_experiments` | 0 | 0 |
| `reports` | 1 | 1 |
| `audit_logs` | 8 | 8 |
| `alembic_version` | — | 1 (`0001_baseline`) |

## Synthetic Dataset Provenance Correction

Updated `datasets.is_synthetic = 1` for all **9** synthetic dataset records in `RoadSafe-AI-Next/data/roadsafe_v2.db`:
- `indian_roads_dataset_utf8.csv` (`5c81b22f-...`)
- `Bengaluru_SYNTHETIC_Training_01.csv` through `Bengaluru_SYNTHETIC_Training_08.csv`

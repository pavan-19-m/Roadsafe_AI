# V. System Architecture

RoadSafe AI Next is implemented as a modular client-server platform:
- **API & Security Layer (`backend/app/`):** FastAPI (`v1` routers under `/api/v1`) with Argon2id password hashing, HS256 JWT + rotating SHA-256 refresh tokens, double-submit CSRF protection, RBAC (`ADMIN`, `ANALYST`, `VIEWER`), sliding-window rate limiting, and magic-byte/ZIP-traversal upload validation.
- **Persistence & Storage:** SQLAlchemy 2.x with Alembic (`0001_baseline`, 12 core tables) supporting SQLite (local/CI) and PostgreSQL 16 (Docker), paired with a unified `StorageBackend` supporting local filesystem (`storage_objects/`) and S3/MinIO.
- **Automatic Report Generation Studio:** Collects persisted datasets, models, predictions, SHAP attributions, Grad-CAM overlays, and training histories into a canonical Report IR and exports styled PDF (`reportlab`), DOCX (`python-docx`), Markdown, and CSV artifacts.
- **Frontend & 3D Visualization:** React 19, TypeScript, Tailwind CSS v4, Recharts, and React Three Fiber / Three.js (`RoadScene.tsx`, `VehicleScene.tsx`, `ModelPipelineScene.tsx`).

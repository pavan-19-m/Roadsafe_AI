# Privacy Policy — RoadSafe AI Next

*Effective for local and self-hosted RoadSafe AI Next deployments.*

## 1. Information Processed by the Application
- **Account Data:** Email address, full name, role (`ADMIN`, `ANALYST`, `VIEWER`), account active status, and Argon2id password hashes stored in the configured relational database (`SQLite` or `PostgreSQL`).
- **Session & Security Cookies:** `access_token` (HttpOnly JWT), `refresh_token` (HttpOnly rotating token), and `csrf_token` (double-submit CSRF cookie), plus security audit logs (`AuditLog` recording user ID, action, resource, and request IP when available).
- **Uploaded Datasets & Images:** CSV accident datasets, ZIP archives, and road/vehicle images uploaded by authenticated `ADMIN` or `ANALYST` users, stored under the configured storage backend (`LOCAL_STORAGE_DIR` or `S3`/`MinIO`).
- **Inference & Generated Reports:** Severity predictions, SHAP explanations, Grad-CAM heatmaps, and Report Studio artifacts (`PDF`, `DOCX`, `Markdown`, `CSV`).

## 2. Data Retention & Deletion
- RoadSafe AI Next runs locally or within the operator's infrastructure; no telemetry or uploaded data is transmitted to external third-party AI APIs by the core application.
- Administrators can manage or delete user accounts via `/api/v1/users/{user_id}` and remove datasets/reports through the platform APIs.
- Operators are responsible for configuring retention schedules, database backups, and TLS (`COOKIE_SECURE=true`) in production environments.

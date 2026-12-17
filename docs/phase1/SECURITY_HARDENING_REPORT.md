# Security Hardening Report — RoadSafe-AI-Next

1. **Removed Prefilled Admin Credentials (`frontend/src/pages/LoginPage.tsx`):** Replaced hardcoded `admin@roadsafe.ai` and `Admin@12345` initial `useState` values with empty strings `""`.
2. **Removed Hardcoded Production Secret Fallbacks (`backend/app/core/config.py`):**
   - Removed hardcoded `SECRET_KEY` and `minioadmin` defaults.
   - Added `@model_validator(mode="after")` (`_validate_security_settings`):
     - When `APP_ENV` is not `development` or `test`, startup fails with `ValueError` if `SECRET_KEY` is missing/placeholder/`< 32` chars, if `DEBUG=True`, or if `STORAGE_BACKEND="s3"` uses empty or `"minioadmin"` credentials.
     - In `development`/`test`, an unset `SECRET_KEY` generates an ephemeral per-process secret via `secrets.token_urlsafe(32)`.
3. **Preserved Core Security Controls:** Argon2id password hashing, HS256 JWT + rotating SHA-256 refresh tokens, double-submit CSRF, RBAC (`ADMIN`/`ANALYST`/`VIEWER`), sliding-window rate limiting, and upload magic-byte/ZIP-traversal checks remain intact.
4. **Git & Environment Hygiene:** Updated `.env.example` with safe placeholders and `.gitignore` to exclude `.env`, `.env.*` (except `.env.example`), `*.db`, `*.sqlite*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.crt`, `storage_objects/`, `frontend/node_modules/`, and `frontend/dist/`.
5. **No Real Secrets Committed:** Verified via `git status` and untracked file pattern scan.

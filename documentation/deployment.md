# RoadSafe AI -- Deployment & Operations Guide

## 1. Local Development (Without Docker)
1. Activate a Python 3.12+ virtual environment and install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` and apply Alembic migrations:
   ```bash
   alembic upgrade head
   ```
3. Build the React frontend:
   ```bash
   cd frontend && npm ci && npm run build
   ```
4. Launch the unified FastAPI + SPA server:
   ```bash
   python run.py --no-browser
   ```
   Open `http://127.0.0.1:8000` (API docs at `http://127.0.0.1:8000/docs`).
   On an empty database, `bootstrap_default_users()` seeds initial development accounts (`admin@roadsafe.ai`, `analyst@roadsafe.ai`, `viewer@roadsafe.ai`); rotate all default passwords immediately in any shared or production deployment.

## 2. Docker Compose Deployment (PostgreSQL + Redis + MinIO + Celery + Nginx)
1. Copy `.env.production.example` to `.env` and set strong values for `SECRET_KEY`, `POSTGRES_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, and `CORS_ORIGINS`.
2. Start the full stack (note: Docker/Compose execution must be validated on a Docker-enabled host):
   ```bash
   docker compose up --build -d
   ```
3. Run Alembic migrations inside the backend container:
   ```bash
   docker compose exec backend alembic upgrade head
   ```
4. Verify `/api/v1/health` and `/api/v1/ready`.

## 3. Cloud Deployment & Scaling Path
- **Frontend:** Static Vite build served via Nginx, Cloudflare Pages, or Vercel.
- **API & Celery Workers:** Containerized (`Dockerfile.backend`) on Render, Railway, Fly.io, or AWS ECS. Scale API replicas horizontally (stateless JWT) and scale Celery worker concurrency independently.
- **PostgreSQL & Redis:** Managed PostgreSQL (Neon/Supabase/RDS) and Managed Redis (Upstash/ElastiCache).
- **Object Storage:** AWS S3, Cloudflare R2, or MinIO via `STORAGE_BACKEND=s3`.

## 4. Backup & Recovery
- **PostgreSQL:** `pg_dump -Fc roadsafe > roadsafe_$(date +%F).dump` and restore via `pg_restore -d roadsafe`.
- **Object Storage:** Sync MinIO/S3 bucket (`mc mirror` or `aws s3 sync`) to cold backup storage.

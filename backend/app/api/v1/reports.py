"""Report Generation Studio & download routes (/api/v1/reports)."""

import io
import json
import threading
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ...core.exceptions import NotFoundError
from ...db.models import Report, TrainingJob, User
from ...db.session import SessionLocal, get_db
from ...schemas import ReportCreateRequest
from ...security.rbac import Role, get_current_user, require_roles
from ...services.report_service import generate_evaluation_report
from ...services.report_studio import (
    REPORT_CATEGORIES,
    export_csv_bytes,
    export_docx_bytes,
    export_pdf_bytes,
    get_available_sources,
)
from ...storage.factory import get_storage

router = APIRouter(prefix="/reports", tags=["Reports"])


def _load_report_ir(rep: Report) -> dict:
    storage = get_storage()
    ir_key = (rep.summary_data or {}).get("report_ir_key")
    if ir_key and storage.exists(ir_key):
        try:
            return json.loads(storage.get_bytes(ir_key).decode("utf-8"))
        except Exception:
            pass
    return {
        "metadata": {
            "report_id": rep.id,
            "title": rep.title,
            "category_id": rep.report_type,
            "category_name": (rep.summary_data or {}).get("category_name", rep.report_type),
            "generated_at": str(rep.created_at),
            "provenance_summary": "Legacy or summary report.",
            "source_counts": (rep.summary_data or {}).get("source_counts", {}),
        },
        "sections": [],
        "chart_keys": (rep.summary_data or {}).get("chart_keys", {}),
        "models": (rep.summary_data or {}).get("models", []),
    }


@router.get("/categories")
def list_report_categories(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return {
        "categories": [
            {
                "id": c.id,
                "name": c.name,
                "description": c.description,
                "default_title": c.default_title,
                "primary_sources": c.primary_sources,
            }
            for c in REPORT_CATEGORIES
        ],
        "available_sources": get_available_sources(db),
    }


@router.post("", status_code=201)
def create_report(
    payload: ReportCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.ADMIN, Role.ANALYST)),
):
    rep = generate_evaluation_report(
        db=db,
        user_id=user.id,
        title=payload.title,
        report_type=payload.report_type,
        dataset_id=payload.dataset_id,
    )
    return {
        "id": rep.id,
        "title": rep.title,
        "report_type": rep.report_type,
        "format": rep.format,
        "summary_data": rep.summary_data,
        "created_at": rep.created_at,
    }


def _run_async_report_job(job_id: str, user_id: str, title: Optional[str], report_type: str, dataset_id: Optional[str]) -> None:
    db = SessionLocal()
    try:
        job = db.query(TrainingJob).filter(TrainingJob.id == job_id).first()
        if not job:
            return
        job.status = "RUNNING"
        job.progress = 0.25
        job.started_at = datetime.now(timezone.utc)
        job.logs = ["Collecting saved datasets, models, predictions, SHAP, and Grad-CAM records..."]
        db.commit()

        rep = generate_evaluation_report(
            db=db,
            user_id=user_id,
            title=title,
            report_type=report_type,
            dataset_id=dataset_id,
        )
        job.status = "COMPLETED"
        job.progress = 1.0
        job.completed_at = datetime.now(timezone.utc)
        job.configuration = {**(job.configuration or {}), "report_id": rep.id}
        job.logs = [*(job.logs or []), f"Generated report {rep.id} ({rep.report_type})."]
        db.commit()
    except Exception as exc:
        job = db.query(TrainingJob).filter(TrainingJob.id == job_id).first()
        if job:
            job.status = "FAILED"
            job.error_message = str(exc)
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


@router.post("/generate-async", status_code=202)
def create_report_async(
    payload: ReportCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.ADMIN, Role.ANALYST)),
):
    job = TrainingJob(
        id=str(uuid.uuid4()),
        dataset_id=payload.dataset_id,
        model_type="report_generation",
        configuration={"title": payload.title, "report_type": payload.report_type, "dataset_id": payload.dataset_id},
        status="QUEUED",
        progress=0.0,
        logs=["Queued automatic report generation."],
        epoch_history=[],
        created_by=user.id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    threading.Thread(
        target=_run_async_report_job,
        args=(job.id, user.id, payload.title, payload.report_type, payload.dataset_id),
        daemon=True,
    ).start()
    return {"job_id": job.id, "status": job.status, "progress": job.progress}


@router.get("/jobs/{job_id}")
def get_report_job(
    job_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    job = db.query(TrainingJob).filter(TrainingJob.id == job_id, TrainingJob.model_type == "report_generation").first()
    if not job:
        raise NotFoundError("Report generation job not found")
    return {
        "job_id": job.id,
        "status": job.status,
        "progress": job.progress,
        "logs": job.logs,
        "error_message": job.error_message,
        "report_id": (job.configuration or {}).get("report_id"),
    }


@router.get("")
def list_reports(
    limit: int = Query(default=50, ge=1, le=200),
    report_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Report)
    if report_type:
        query = query.filter(Report.report_type == report_type)
    if q:
        query = query.filter(Report.title.ilike(f"%{q.strip()}%"))
    rows = query.order_by(Report.created_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "report_type": r.report_type,
            "format": r.format,
            "summary_data": r.summary_data,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.get("/{report_id}")
def get_report(report_id: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise NotFoundError("Report not found")
    content = get_storage().get_bytes(r.file_path).decode("utf-8")
    return {
        "id": r.id,
        "title": r.title,
        "report_type": r.report_type,
        "content": content,
        "report_ir": _load_report_ir(r),
        "summary_data": r.summary_data,
        "created_at": r.created_at,
    }


@router.get("/{report_id}/charts/{chart_slug}")
def get_report_chart(
    report_id: str,
    chart_slug: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise NotFoundError("Report not found")
    chart_keys = (r.summary_data or {}).get("chart_keys", {})
    key = chart_keys.get(chart_slug)
    if not key or not get_storage().exists(key):
        raise NotFoundError("Chart artifact not found")
    return StreamingResponse(io.BytesIO(get_storage().get_bytes(key)), media_type="image/png")


@router.get("/{report_id}/download")
def download_report(
    report_id: str,
    format: Optional[str] = Query(default=None, pattern="^(md|pdf|docx|csv)$"),
    output_format: Optional[str] = Query(default=None, pattern="^(markdown|md|csv|pdf|docx)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise NotFoundError("Report not found")

    fmt = (format or output_format or "md").lower()
    if fmt == "markdown":
        fmt = "md"

    storage = get_storage()
    ir = _load_report_ir(r)

    if fmt == "csv":
        csv_bytes = export_csv_bytes(r, ir)
        return StreamingResponse(
            io.BytesIO(csv_bytes),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="roadsafe_report_{r.id[:8]}.csv"'},
        )
    if fmt == "pdf":
        pdf_bytes = export_pdf_bytes(ir, storage)
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="roadsafe_report_{r.id[:8]}.pdf"'},
        )
    if fmt == "docx":
        docx_bytes = export_docx_bytes(ir, storage)
        return StreamingResponse(
            io.BytesIO(docx_bytes),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="roadsafe_report_{r.id[:8]}.docx"'},
        )

    data = storage.get_bytes(r.file_path)
    return StreamingResponse(
        io.BytesIO(data),
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="roadsafe_report_{r.id[:8]}.md"'},
    )

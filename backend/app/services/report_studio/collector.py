"""Automatic data collector for Report Generation Studio.

Collects real saved records from SQLAlchemy and local/S3 storage without fabricating metrics.
"""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from ...db.models import (
    BatchImageExperiment,
    Dataset,
    DatasetVersion,
    ImageAnalysis,
    ModelRecord,
    Prediction,
    TrainingJob,
)
from ...storage.factory import get_storage
from ..dataset_service import dataset_source_kind


def _load_ablation_results() -> Optional[Dict[str, Any]]:
    p = Path("saved_models/ablation_results.json")
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None


def get_available_sources(db: Session) -> Dict[str, Any]:
    datasets = db.query(Dataset).filter(Dataset.status != "ARCHIVED").order_by(Dataset.created_at.desc()).all()
    active_models = db.query(ModelRecord).filter(ModelRecord.status == "ACTIVE").all()
    all_models = db.query(ModelRecord).all()
    predictions = db.query(Prediction).all()
    shap_predictions = [p for p in predictions if (p.explanation_data or {}).get("shap_values") or (p.explanation_data or {}).get("contributions")]
    image_analyses = db.query(ImageAnalysis).all()
    training_jobs = db.query(TrainingJob).all()
    batch_img_exps = db.query(BatchImageExperiment).all()

    return {
        "datasets_count": len(datasets),
        "datasets_synthetic_count": sum(1 for d in datasets if d.is_synthetic),
        "datasets_real_count": sum(1 for d in datasets if not d.is_synthetic),
        "active_models_count": len(active_models),
        "total_models_count": len(all_models),
        "predictions_count": len(predictions),
        "shap_predictions_count": len(shap_predictions),
        "image_analyses_count": len(image_analyses),
        "road_hazard_count": sum(1 for i in image_analyses if "road" in (i.task_type or "").lower() or "hazard" in (i.task_type or "").lower()),
        "vehicle_damage_count": sum(1 for i in image_analyses if "damage" in (i.task_type or "").lower()),
        "training_jobs_count": len(training_jobs),
        "batch_shap_jobs_count": sum(1 for j in training_jobs if j.model_type == "batch_shap"),
        "batch_image_experiments_count": len(batch_img_exps),
        "has_ablation_results": _load_ablation_results() is not None,
        "datasets": [
            {
                "id": d.id,
                "name": d.name,
                "row_count": d.row_count,
                "is_synthetic": bool(d.is_synthetic),
                "source_kind": dataset_source_kind(d),
            }
            for d in datasets
        ],
    }


def collect_report_data(db: Session, dataset_id: Optional[str] = None) -> Dict[str, Any]:
    datasets_q = db.query(Dataset).filter(Dataset.status != "ARCHIVED").order_by(Dataset.created_at.desc())
    datasets = datasets_q.all()
    selected_dataset = next((d for d in datasets if d.id == dataset_id), None) if dataset_id else (datasets[0] if datasets else None)

    models = db.query(ModelRecord).order_by(ModelRecord.created_at.desc()).all()
    active_models = [m for m in models if m.status == "ACTIVE"]

    if dataset_id:
        version_ids = {row.id for row in db.query(DatasetVersion).filter_by(dataset_id=dataset_id).all()}
        scoped_models = [
            m for m in active_models
            if m.dataset_version_id in version_ids
            or any(src.get("id") == dataset_id for src in (m.configuration or {}).get("datasets", []))
        ]
        if scoped_models:
            active_models = scoped_models

    predictions = db.query(Prediction).order_by(Prediction.created_at.desc()).limit(200).all()
    image_analyses = db.query(ImageAnalysis).order_by(ImageAnalysis.created_at.desc()).limit(100).all()
    training_jobs = db.query(TrainingJob).order_by(TrainingJob.created_at.desc()).limit(100).all()
    batch_experiments = db.query(BatchImageExperiment).order_by(BatchImageExperiment.created_at.desc()).limit(50).all()
    dataset_versions = db.query(DatasetVersion).order_by(DatasetVersion.created_at.desc()).limit(50).all()
    ablation = _load_ablation_results()

    # Load latest batch SHAP summary if present in storage
    batch_shap_summaries: List[Dict[str, Any]] = []
    storage = get_storage()
    for job in training_jobs:
        if job.model_type == "batch_shap" and job.status == "COMPLETED":
            report_key = f"reports/batch/{job.id}.json"
            if storage.exists(report_key):
                try:
                    raw = json.loads(storage.get_bytes(report_key).decode("utf-8"))
                    batch_shap_summaries.append({
                        "job_id": job.id,
                        "total_rows": raw.get("total_rows"),
                        "summary": raw.get("summary"),
                        "model_name": raw.get("model_name"),
                    })
                except Exception:
                    pass
            if len(batch_shap_summaries) >= 3:
                break

    return {
        "datasets": datasets,
        "selected_dataset": selected_dataset,
        "dataset_versions": dataset_versions,
        "models": models,
        "active_models": active_models,
        "predictions": predictions,
        "image_analyses": image_analyses,
        "training_jobs": training_jobs,
        "batch_experiments": batch_experiments,
        "batch_shap_summaries": batch_shap_summaries,
        "ablation": ablation,
        "source_counts": {
            "datasets": len(datasets),
            "active_models": len(active_models),
            "total_models": len(models),
            "predictions": len(predictions),
            "image_analyses": len(image_analyses),
            "training_jobs": len(training_jobs),
            "batch_experiments": len(batch_experiments),
        },
    }

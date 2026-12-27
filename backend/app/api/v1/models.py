"""Model registry & evaluation routes (/api/v1/models)."""

import json
import os
import io
import threading

import torch
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from ...core.exceptions import AppError, NotFoundError
from ...db.models import AuditLog, ModelRecord, TrainingJob, User
from ...db.session import get_db
from ...schemas import ModelRecordOut
from ...security.rbac import Role, get_current_user, require_roles
from ...services.audit_service import log_audit_event

router = APIRouter(prefix="/models", tags=["Models"])
_status_lock = threading.Lock()
_CORE_REQUIRED_TYPES = {
    "haka",
    "standalone_kan",
    "gradient_boosting",
    "logistic_regression",
    "accident_scene_cnn",
    "road_hazard_cnn",
}


@router.get("", response_model=List[ModelRecordOut])
def list_models(
    model_type: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(ModelRecord)
    if model_type:
        q = q.filter(ModelRecord.model_type == model_type)
    if status:
        q = q.filter(ModelRecord.status == status)
    rows = q.order_by(ModelRecord.created_at.desc()).all()
    return [ModelRecordOut.model_validate(r) for r in rows]


@router.get("/ablation")
def get_ablation_results(_: User = Depends(get_current_user)):
    ablation_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "saved_models", "ablation_results.json")
    )
    if not os.path.isfile(ablation_path):
        return {"available": False, "results": {}}
    with open(ablation_path, "r", encoding="utf-8") as f:
        return {"available": True, "results": json.load(f)}


@router.get("/{model_id}", response_model=ModelRecordOut)
def get_model(model_id: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rec = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not rec:
        raise NotFoundError("Model not found")
    return ModelRecordOut.model_validate(rec)


@router.get("/{model_id}/metrics")
def get_model_metrics(model_id: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rec = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not rec:
        raise NotFoundError("Model not found")
    return {
        "model_id": rec.id,
        "name": rec.name,
        "model_type": rec.model_type,
        "version": rec.version,
        "metrics": rec.metrics,
    }


@router.get("/{model_id}/history")
def get_model_history(model_id: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rec = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not rec:
        raise NotFoundError("Model not found")
    versions = (
        db.query(ModelRecord)
        .filter(ModelRecord.model_type == rec.model_type)
        .order_by(ModelRecord.version.desc())
        .all()
    )
    version_ids = [v.id for v in versions]
    audit_rows = (
        db.query(AuditLog)
        .filter(
            AuditLog.resource_type == "model",
            AuditLog.resource_id.in_(version_ids),
            AuditLog.action.in_(["MODEL_STATUS_CHANGE", "MODEL_ROLLBACK"]),
        )
        .order_by(AuditLog.created_at.desc())
        .limit(30)
        .all()
    )
    user_ids = {a.user_id for a in audit_rows if a.user_id}
    users_by_id = {u.id: u.email for u in db.query(User).filter(User.id.in_(user_ids)).all()} if user_ids else {}
    job = db.query(TrainingJob).filter(TrainingJob.id == rec.training_job_id).first() if rec.training_job_id else None
    return {
        "model_id": rec.id,
        "versions": [ModelRecordOut.model_validate(v) for v in versions],
        "epoch_history": job.epoch_history if job else [],
        "activation_history": [
            {
                "id": a.id,
                "action": a.action,
                "resource_id": a.resource_id,
                "actor_email": users_by_id.get(a.user_id, "system"),
                "details": a.details,
                "created_at": a.created_at,
            }
            for a in audit_rows
        ],
    }


def check_artifacts(record):
    from ...ml.accident_cnn import build_accident_resnet18
    from ...ml.image_cnn import RoadHazardCNN
    from ....models.image_cnn import RoadHazardCNN as LegacyRoadHazardCNN
    from ...services.damage_service import DAMAGE_MODEL
    from ...services.model_service import feature_schema, load_registered_model_and_preprocessor
    from ...storage.factory import get_storage

    if not record.artifact_path or not get_storage().exists(record.artifact_path):
        raise ValueError("Model checkpoint artifact is missing from storage")

    if record.model_type in {"road_hazard_cnn", "accident_scene_cnn", DAMAGE_MODEL}:
        raw = get_storage().get_bytes(record.artifact_path)
        checkpoint = torch.load(io.BytesIO(raw), map_location="cpu", weights_only=True)
        if record.model_type == "road_hazard_cnn":
            legacy = "model_state_dict" in checkpoint
            model = LegacyRoadHazardCNN() if legacy else RoadHazardCNN()
            state = checkpoint["model_state_dict" if legacy else "state_dict"]
        else:
            damage = record.model_type == DAMAGE_MODEL
            if damage and (checkpoint.get("class_names") != ["Minor", "Moderate", "Severe"]
                           or checkpoint.get("preprocessing") != "resnet18-imagenet-224-v1"):
                raise ValueError("Damage checkpoint metadata is incompatible")
            model = build_accident_resnet18(3 if damage else 2, pretrained=False)
            state = checkpoint["state_dict"]
        model.load_state_dict(state)
        return {"labels": checkpoint.get("class_names"), "preprocessing": checkpoint.get("preprocessing")}
    model, bundle = load_registered_model_and_preprocessor(record)
    if not bundle or bundle.get("background_sample") is None:
        raise ValueError("Fitted preprocessing or SHAP background is missing")
    schema = feature_schema(bundle)
    if not schema:
        raise ValueError("Fitted preprocessing schema is empty")
    if hasattr(model, "classes_") and list(model.classes_) != [0, 1, 2]:
        raise ValueError("Checkpoint class ordering is incompatible with Minor/Serious/Fatal")
    if model.predict_proba(bundle["background_sample"][:1]).shape != (1, 3):
        raise ValueError("Checkpoint output is incompatible with the fitted preprocessing")
    return {"schema": schema, "feature_count": len(schema), "preprocessing_sha256": bundle["preprocessing_sha256"]}


@router.get("/{model_id}/verify")
def verify_model(model_id: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    record = db.get(ModelRecord, model_id)
    if not record:
        raise NotFoundError("Model not found")
    try:
        details = check_artifacts(record)
    except Exception as exc:
        return {"compatible": False, "detail": str(exc)}
    return {"compatible": True, "detail": "Checkpoint loaded successfully", **details}


def _begin_locked_model_tx(db: Session, model_id: str) -> ModelRecord:
    """Start a write-locked transaction across threads and processes, then load target ModelRecord."""
    dialect = db.bind.dialect.name if db.bind is not None else ""
    if dialect == "sqlite":
        # End any prior read-only implicit transaction so BEGIN IMMEDIATE acquires the RESERVED write lock.
        if db.in_transaction():
            db.rollback()
        db.execute(text("BEGIN IMMEDIATE"))
    rec = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not rec:
        raise NotFoundError("Model not found")
    if dialect == "postgresql":
        db.query(ModelRecord).filter(ModelRecord.model_type == rec.model_type).with_for_update().all()
    return rec


@router.patch("/{model_id}/status", response_model=ModelRecordOut)
def set_model_status(
    model_id: str,
    request: Request,
    status_value: str = Query(pattern="^(ACTIVE|INACTIVE)$"),
    reason: Optional[str] = Query(default=None, max_length=300),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.ADMIN)),
):
    actor_id = user.id
    client_ip = request.client.host if request.client else None
    with _status_lock:
        try:
            rec = _begin_locked_model_tx(db, model_id)
            prev_status = rec.status
            prev_active = (
                db.query(ModelRecord)
                .filter(
                    ModelRecord.model_type == rec.model_type,
                    ModelRecord.id != rec.id,
                    ModelRecord.status == "ACTIVE",
                )
                .order_by(ModelRecord.version.desc())
                .first()
            )
            if status_value == "ACTIVE":
                try:
                    check_artifacts(rec)
                except Exception as exc:
                    raise AppError(f"Cannot activate this version: {exc}", status_code=409) from exc
                db.query(ModelRecord).filter(
                    ModelRecord.model_type == rec.model_type, ModelRecord.id != rec.id, ModelRecord.status == "ACTIVE"
                ).update({"status": "INACTIVE"}, synchronize_session=False)
            else:
                if rec.model_type in _CORE_REQUIRED_TYPES and prev_status == "ACTIVE" and prev_active is None:
                    raise AppError(
                        f"Cannot deactivate the only active version for '{rec.model_type}'. Activate a replacement version first.",
                        status_code=409,
                    )
            rec.status = status_value
            log_audit_event(
                db,
                "MODEL_STATUS_CHANGE",
                "model",
                user_id=actor_id,
                resource_id=rec.id,
                details={
                    "status": status_value,
                    "previous_status": prev_status,
                    "model_type": rec.model_type,
                    "version": rec.version,
                    "previous_active_id": prev_active.id if prev_active else None,
                    "previous_active_version": prev_active.version if prev_active else None,
                    "reason": (reason or "").strip() or "Administrator registry update",
                },
                ip_address=client_ip,
                commit=False,
            )
            db.commit()
            db.refresh(rec)
            return ModelRecordOut.model_validate(rec)
        except (IntegrityError, OperationalError) as exc:
            db.rollback()
            raise AppError("Concurrent model activation conflict; please retry.", status_code=409) from exc
        except Exception:
            db.rollback()
            raise


@router.post("/{model_id}/rollback", response_model=ModelRecordOut)
def rollback_model_version(
    model_id: str,
    request: Request,
    reason: Optional[str] = Query(default=None, max_length=300),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.ADMIN)),
):
    actor_id = user.id
    client_ip = request.client.host if request.client else None
    with _status_lock:
        try:
            rec = _begin_locked_model_tx(db, model_id)
            last_change = (
                db.query(AuditLog)
                .filter(
                    AuditLog.resource_type == "model",
                    AuditLog.resource_id == rec.id,
                    AuditLog.action.in_(["MODEL_STATUS_CHANGE", "MODEL_ROLLBACK"]),
                )
                .order_by(AuditLog.created_at.desc())
                .first()
            )
            prev_id = (last_change.details or {}).get("previous_active_id") if last_change else None
            target = db.get(ModelRecord, prev_id) if prev_id else None
            if not target or target.id == rec.id or target.model_type != rec.model_type:
                target = (
                    db.query(ModelRecord)
                    .filter(
                        ModelRecord.model_type == rec.model_type,
                        ModelRecord.id != rec.id,
                        ModelRecord.status == "INACTIVE",
                    )
                    .order_by(ModelRecord.version.desc())
                    .first()
                )
            if not target:
                raise AppError("No earlier compatible version available to roll back to", status_code=409)
            try:
                check_artifacts(target)
            except Exception as exc:
                raise AppError(f"Rollback target failed compatibility verification: {exc}", status_code=409) from exc

            db.query(ModelRecord).filter(
                ModelRecord.model_type == rec.model_type, ModelRecord.id != target.id, ModelRecord.status == "ACTIVE"
            ).update({"status": "INACTIVE"}, synchronize_session=False)
            target.status = "ACTIVE"
            log_audit_event(
                db,
                "MODEL_ROLLBACK",
                "model",
                user_id=actor_id,
                resource_id=target.id,
                details={
                    "status": "ACTIVE",
                    "model_type": target.model_type,
                    "version": target.version,
                    "previous_active_id": rec.id,
                    "previous_active_version": rec.version,
                    "reason": (reason or "").strip() or f"Rolled back from v{rec.version} to v{target.version}",
                },
                ip_address=client_ip,
                commit=False,
            )
            db.commit()
            db.refresh(target)
            return ModelRecordOut.model_validate(target)
        except (IntegrityError, OperationalError) as exc:
            db.rollback()
            raise AppError("Concurrent model rollback conflict; please retry.", status_code=409) from exc
        except Exception:
            db.rollback()
            raise

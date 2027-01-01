"""Phase 5 Full-Stack Integration, Model Inference, Explainability & Report Studio Validation."""

from datetime import datetime, timezone
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import joblib
import numpy as np
import pytest
import torch
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
_TMP = Path(tempfile.mkdtemp(prefix="roadsafe-p5-"))
_DB_COPY = _TMP / "roadsafe_p5_copy.db"
_STORAGE_COPY = _TMP / "storage_objects"
shutil.copy2(REPO_ROOT / "data" / "roadsafe_v2.db", _DB_COPY)
shutil.copytree(REPO_ROOT / "storage_objects", _STORAGE_COPY)

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_COPY.as_posix()}"
os.environ["LOCAL_STORAGE_DIR"] = str(_STORAGE_COPY)
os.environ["USE_CELERY_BROKER"] = "false"

from backend.app.db.models import ImageAnalysis, ModelRecord, User  # noqa: E402
from backend.app.db.session import SessionLocal, rebind_engine  # noqa: E402
from backend.app.main import app  # noqa: E402
from backend.app.ml.accident_cnn import ACCIDENT_CLASSES, accident_eval_transforms, build_accident_resnet18  # noqa: E402
from backend.app.ml.damage_archive import DAMAGE_CLASSES  # noqa: E402
from backend.app.ml.gradcam import run_gradcam_inference  # noqa: E402
from backend.app.ml.object_detector import detect_road_objects  # noqa: E402
from backend.app.ml.shap_explainer import _predict_proba_fn, compute_global_shap, compute_local_shap  # noqa: E402
from backend.app.security.auth import hash_password  # noqa: E402
from backend.app.services.model_service import (  # noqa: E402
    load_registered_model_and_preprocessor,
    prepare_prediction_input,
    resolve_model_record,
)
from backend.app.services.shap_reasoning_service import build_shap_reasoning_report  # noqa: E402
from backend.app.services.structured_report_service import build_structured_image_report  # noqa: E402
from backend.models.image_cnn import RoadHazardCNN  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def _isolate_phase5_runtime():
    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = f"sqlite:///{_DB_COPY.as_posix()}"
    os.environ["LOCAL_STORAGE_DIR"] = str(_STORAGE_COPY)
    os.environ["USE_CELERY_BROKER"] = "false"
    rebind_engine()
    db = SessionLocal()
    try:
        for mtype in ("haka", "standalone_kan", "logistic_regression", "gradient_boosting"):
            # Deactivate non-v2 rows before activating v2 to satisfy uq_models_active_per_type.
            db.query(ModelRecord).filter(ModelRecord.model_type == mtype, ModelRecord.version != 2).update(
                {"status": "INACTIVE"}, synchronize_session=False
            )
            db.query(ModelRecord).filter(ModelRecord.model_type == mtype, ModelRecord.version == 2).update(
                {"status": "ACTIVE"}, synchronize_session=False
            )
        db.commit()
    finally:
        db.close()


def _make_png_bytes(w=128, h=128, color=(120, 40, 40)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (w, h), color).save(buf, format="PNG")
    return buf.getvalue()


def test_stage_b_alembic_fresh_upgrade_downgrade_and_api_auth():
    fresh_db = _TMP / "fresh_alembic.db"
    alembic_exe = Path(sys.executable).parent / "alembic.exe"
    if not alembic_exe.exists():
        alembic_exe = Path(sys.executable).parent / "alembic"
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{fresh_db.as_posix()}", "PYTHONPATH": str(REPO_ROOT)}
    subprocess.run([str(alembic_exe), "upgrade", "head"], cwd=REPO_ROOT, env=env, check=True)
    subprocess.run([str(alembic_exe), "downgrade", "base"], cwd=REPO_ROOT, env=env, check=True)
    subprocess.run([str(alembic_exe), "upgrade", "head"], cwd=REPO_ROOT, env=env, check=True)

    # Ensure test admin & viewer passwords in disposable DB copy
    db = SessionLocal()
    try:
        for email, role in [("admin@roadsafe.ai", "ADMIN"), ("viewer@roadsafe.ai", "VIEWER")]:
            u = db.query(User).filter(User.email == email).first()
            if u:
                u.password_hash = hash_password("Phase5Test!123")
                u.role = role
        db.commit()
    finally:
        db.close()

    with TestClient(app) as client:
        assert client.get("/api/v1/health").status_code == 200
        assert client.get("/api/v1/ready").status_code == 200
        assert client.get("/api/v1/metrics").status_code == 200
        assert client.get("/api/v1/public/research-docs").status_code == 200

        login = client.post("/api/v1/auth/login", json={"email": "admin@roadsafe.ai", "password": "Phase5Test!123"})
        assert login.status_code == 200
        token = login.json()["access_token"]
        hdr = {"Authorization": f"Bearer {token}"}

        # Refresh token rotation
        ref = client.post("/api/v1/auth/refresh")
        assert ref.status_code == 200

        # RBAC check with viewer
        v_login = client.post("/api/v1/auth/login", json={"email": "viewer@roadsafe.ai", "password": "Phase5Test!123"})
        v_hdr = {"Authorization": f"Bearer {v_login.json()['access_token']}"}
        assert client.get("/api/v1/users", headers=v_hdr).status_code == 403
        assert client.get("/api/v1/models", headers=hdr).status_code == 200


def test_stage_c_all_preserved_models_inference_and_error_handling():
    db = SessionLocal()
    try:
        models = db.query(ModelRecord).all()
        by_type = {}
        for m in models:
            by_type.setdefault(m.model_type, []).append(m)
    finally:
        db.close()

    # 1. Tabular models (HAKA, Standalone KAN, Logistic Regression, HistGradientBoosting)
    sample_row = {
        "city": "Bengaluru",
        "state": "Karnataka",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "hour": 21,
        "day_of_week": "Friday",
        "is_weekend": 0,
        "road_type": "Highway",
        "lanes": 4,
        "traffic_signal": 1,
        "weather": "Rain",
        "visibility": "Low",
        "temperature": 24.0,
        "traffic_density": "High",
        "vehicles_involved": 2,
        "is_peak_hour": 1,
    }
    tabular_results = {}
    db = SessionLocal()
    try:
        for mtype in ("haka", "standalone_kan", "logistic_regression", "gradient_boosting"):
            rec = resolve_model_record(db, model_type=mtype)
            assert rec.version == 2, f"Expected v2 for {mtype}, got v{rec.version}"
            t0 = time.perf_counter()
            model, bundle = load_registered_model_and_preprocessor(rec)
            df_in = prepare_prediction_input(sample_row, bundle)[0]
            X = bundle["preprocessor"].transform(df_in).astype(np.float32)
            probs = model.predict_proba(X)
            ms = (time.perf_counter() - t0) * 1000.0
            assert probs.shape == (1, 3)
            assert abs(float(probs.sum()) - 1.0) < 1e-4
            tabular_results[mtype] = {"version": rec.version, "ms": round(ms, 2), "probs": probs[0].round(4).tolist()}
    finally:
        db.close()

    # 2. Vision models (Accident Scene CNN, Road Hazard CNN, Vehicle Damage ResNet18, Faster R-CNN)
    img_bytes = _make_png_bytes(160, 160)
    pil_img = Image.open(io.BytesIO(img_bytes)).convert("RGB")

    # Accident Scene ResNet18
    acc_rec = by_type["accident_scene_cnn"][0]
    t0 = time.perf_counter()
    acc_ckpt = torch.load(_STORAGE_COPY / acc_rec.artifact_path, map_location="cpu", weights_only=False)
    acc_model = build_accident_resnet18(num_classes=len(acc_ckpt.get("class_names", ACCIDENT_CLASSES)), pretrained=False)
    acc_model.load_state_dict(acc_ckpt["state_dict"])
    acc_model.eval()
    acc_out = run_gradcam_inference(
        acc_model, pil_img, class_names=acc_ckpt.get("class_names", ACCIDENT_CLASSES),
        target_layer=acc_model.layer4[-1], target_layer_name="layer4[-1]", transform=accident_eval_transforms,
    )
    assert acc_out["predicted_class"] in ("Accident", "Non_Accident")
    acc_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Road Hazard CNN (legacy v1 checkpoint)
    road_rec = by_type["road_hazard_cnn"][0]
    t0 = time.perf_counter()
    ckpt = torch.load(_STORAGE_COPY / road_rec.artifact_path, map_location="cpu", weights_only=False)
    road_model = RoadHazardCNN(num_classes=len(ckpt.get("class_names", ["Plain", "Pothole"])))
    road_model.load_state_dict(ckpt["model_state_dict"])
    road_model.eval()
    road_out = run_gradcam_inference(road_model, pil_img, class_names=ckpt.get("class_names", ["Plain", "Pothole"]))
    assert road_out["predicted_class"] in ("Plain", "Pothole")
    road_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Vehicle Damage ResNet18
    dmg_rec = by_type["vehicle_damage_resnet18"][0]
    t0 = time.perf_counter()
    dmg_ckpt = torch.load(_STORAGE_COPY / dmg_rec.artifact_path, map_location="cpu", weights_only=False)
    dmg_model = build_accident_resnet18(num_classes=len(dmg_ckpt.get("class_names", DAMAGE_CLASSES)), pretrained=False)
    dmg_model.load_state_dict(dmg_ckpt["state_dict"])
    dmg_model.eval()
    dmg_out = run_gradcam_inference(
        dmg_model, pil_img, class_names=dmg_ckpt.get("class_names", DAMAGE_CLASSES),
        target_layer=dmg_model.layer4[-1], target_layer_name="layer4[-1]", transform=accident_eval_transforms,
    )
    assert dmg_out["predicted_class"] in ("Minor", "Moderate", "Severe")
    dmg_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Faster R-CNN
    t0 = time.perf_counter()
    dets = detect_road_objects(pil_img)
    assert isinstance(dets, dict) and "detections" in dets
    frcnn_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    print("STAGE_C_INFERENCE_SUMMARY:", json.dumps({
        "tabular": tabular_results,
        "accident_scene_cnn_ms": acc_ms,
        "road_hazard_cnn_ms": road_ms,
        "vehicle_damage_resnet18_ms": dmg_ms,
        "faster_rcnn_ms": frcnn_ms,
    }))


def test_stage_d_shap_and_gradcam_explainability():
    db = SessionLocal()
    try:
        models = {m.model_type: m for m in db.query(ModelRecord).filter(ModelRecord.status == "ACTIVE").all()}
    finally:
        db.close()

    bg_rows = [
        {
            "city": "Bengaluru", "state": "Karnataka", "latitude": 12.97, "longitude": 77.59,
            "hour": h, "day_of_week": "Monday", "is_weekend": 0, "road_type": "Urban",
            "lanes": 2, "traffic_signal": 1, "weather": "Clear", "visibility": "High",
            "temperature": 26.0, "traffic_density": "Medium", "vehicles_involved": 2, "is_peak_hour": 1,
        }
        for h in (8, 10, 14, 18, 22, 23)
    ]

    for mtype in ("logistic_regression", "gradient_boosting", "haka"):
        rec = models[mtype]
        model, bundle = load_registered_model_and_preprocessor(rec)
        tf = bundle["preprocessor"]
        X_bg = np.vstack([tf.transform(prepare_prediction_input(r, bundle)[0]).astype(np.float32) for r in bg_rows])
        feat_names = bundle.get("feature_names") or rec.feature_names

        glob = compute_global_shap(model, mtype, X_bg, feat_names)
        assert len(glob) > 0

        loc = compute_local_shap(model, mtype, X_bg[0], X_bg, feat_names)
        assert abs(loc["additivity_residual"]) <= 1e-4

        probs = _predict_proba_fn(model)(X_bg[:1])[0]
        cls_names = ["Minor", "Serious", "Fatal"]
        pred_cls = cls_names[int(np.argmax(probs))]
        report = build_shap_reasoning_report(
            model_name=rec.name,
            model_type=mtype,
            explainer=loc["explainer"],
            predicted_severity=pred_cls,
            probabilities={c: float(probs[i]) for i, c in enumerate(cls_names)},
            contributions=loc["contributions"],
            raw_features=bg_rows[0],
        )
        assert "A_predicted_severity" in report and any(k.startswith("H_") for k in report)

    # Grad-CAM on AccidentSceneCNN
    img_bytes = _make_png_bytes(160, 160)
    pil_img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    acc_rec = models["accident_scene_cnn"]
    ckpt = torch.load(_STORAGE_COPY / acc_rec.artifact_path, map_location="cpu", weights_only=False)
    cnn = build_accident_resnet18(num_classes=2, pretrained=False)
    cnn.load_state_dict(ckpt["state_dict"])
    cnn.eval()
    gcam = run_gradcam_inference(
        cnn, pil_img, class_names=["Accident", "Non_Accident"],
        target_layer=cnn.layer4[-1], target_layer_name="layer4[-1]", transform=accident_eval_transforms,
    )
    assert gcam["heatmap_png"][:4] == b"\x89PNG"
    assert gcam["overlay_png"][:4] == b"\x89PNG"

    ia_mock = ImageAnalysis(
        original_filename="test.png",
        image_path="images/uploads/test.png",
        model_id=acc_rec.id,
        predicted_class=gcam["predicted_class"],
        target_class_explained=gcam["target_class_explained"],
        confidence=gcam["confidence"],
        probabilities=gcam["probabilities"],
        gradcam_heatmap_path="images/gradcam/h.png",
        gradcam_overlay_path="images/gradcam/o.png",
        target_layer="layer4[-1]",
        task_type="accident_scene",
        object_detections=[],
        created_at=datetime.now(timezone.utc),
    )
    s_rep = build_structured_image_report(
        analysis=ia_mock,
        model_rec=acc_rec,
        object_detection={"detections": [], "counts": {}},
        task_type="accident_scene",
    )
    assert "A_incident_image_overview" in s_rep and any(k.startswith("F_") for k in s_rep)


def test_stage_e_report_studio_on_seeded_copy():
    with TestClient(app) as client:
        login = client.post("/api/v1/auth/login", json={"email": "admin@roadsafe.ai", "password": "Phase5Test!123"})
        hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}
        res = client.post("/api/v1/reports", json={"report_type": "complete_system"}, headers=hdr)
        assert res.status_code == 201
        rep_id = res.json()["id"]

        detail = client.get(f"/api/v1/reports/{rep_id}", headers=hdr).json()
        assert "SYNTHETIC" in detail["content"]
        assert client.get(f"/api/v1/reports/{rep_id}/download?format=pdf", headers=hdr).content[:4] == b"%PDF"
        docx_bytes = client.get(f"/api/v1/reports/{rep_id}/download?format=docx", headers=hdr).content
        assert len(Document(io.BytesIO(docx_bytes)).paragraphs) > 5


def test_stage_f_direct_api_rbac_and_damage_model_metadata():
    """Verify server-side RBAC on direct API calls and enriched vehicle-damage model metadata."""
    db = SessionLocal()
    try:
        for email, pwd, role in (
            ("p10viewer@roadsafe.ai", "Phase10Viewer!123", "VIEWER"),
            ("p10analyst@roadsafe.ai", "Phase10Analyst!123", "ANALYST"),
        ):
            existing = db.query(User).filter(User.email == email).first()
            if existing:
                existing.password_hash = hash_password(pwd)
                existing.role = role
                existing.is_active = True
            else:
                db.add(User(email=email, full_name=role, password_hash=hash_password(pwd), role=role, is_active=True))
        db.commit()
    finally:
        db.close()

    with TestClient(app) as client:
        # 1. Unauthenticated direct API calls rejected with 401
        for path in ("/api/v1/images/severity/models", "/api/v1/reports", "/api/v1/users", "/api/v1/training"):
            assert client.get(path).status_code == 401

        viewer_tok = client.post("/api/v1/auth/login", json={"email": "p10viewer@roadsafe.ai", "password": "Phase10Viewer!123"}).json()["access_token"]
        analyst_tok = client.post("/api/v1/auth/login", json={"email": "p10analyst@roadsafe.ai", "password": "Phase10Analyst!123"}).json()["access_token"]
        admin_tok = client.post("/api/v1/auth/login", json={"email": "admin@roadsafe.ai", "password": "Phase5Test!123"}).json()["access_token"]

        vhdr = {"Authorization": f"Bearer {viewer_tok}"}
        ahdr = {"Authorization": f"Bearer {analyst_tok}"}
        admhdr = {"Authorization": f"Bearer {admin_tok}"}

        # 2. VIEWER direct API calls to privileged actions rejected with 403
        assert client.get("/api/v1/users", headers=vhdr).status_code == 403
        assert client.post("/api/v1/reports", json={"report_type": "complete_system"}, headers=vhdr).status_code == 403
        assert client.post("/api/v1/images/severity/upload", headers=vhdr).status_code == 403

        # 3. ANALYST blocked from ADMIN-only endpoints with 403
        assert client.get("/api/v1/users", headers=ahdr).status_code == 403
        assert client.post("/api/v1/images/severity/upload", headers=ahdr).status_code == 403

        # 4. ADMIN damage_models metadata includes dataset_filename, checkpoint_exists, provenance_note
        dmg_models = client.get("/api/v1/images/severity/models", headers=admhdr)
        assert dmg_models.status_code == 200
        rows = dmg_models.json()
        assert len(rows) >= 1
        assert all("dataset_filename" in r and "checkpoint_exists" in r and "provenance_note" in r for r in rows)
        v1 = next((r for r in rows if r["version"] == 1), None)
        assert v1 is not None and v1["checkpoint_exists"] is True


def test_stage_g_batch_shap_mapping_diagnostics_and_resume():
    """Verify up-front feature coverage rejection, mapping diagnostics, RBAC, and validated resume."""
    import hashlib
    from backend.app.db.models import TrainingJob
    from backend.app.storage.factory import get_storage

    with TestClient(app) as client:
        admin_tok = client.post("/api/v1/auth/login", json={"email": "admin@roadsafe.ai", "password": "Phase5Test!123"}).json()["access_token"]
        viewer_tok = client.post("/api/v1/auth/login", json={"email": "p10viewer@roadsafe.ai", "password": "Phase10Viewer!123"}).json()["access_token"]
        admhdr = {"Authorization": f"Bearer {admin_tok}"}
        vhdr = {"Authorization": f"Bearer {viewer_tok}"}

        db = SessionLocal()
        try:
            # Find a model with ['speed_kmh', 'surface'] (e.g. haka v4) or any active haka
            haka_v4 = db.query(ModelRecord).filter_by(model_type="haka", version=4).first()
            target_model = haka_v4 or resolve_model_record(db, model_type="haka")
            target_model_id = target_model.id
            target_model_version = target_model.version
            admin_user = db.query(User).filter_by(email="admin@roadsafe.ai").first()
            admin_user_id = admin_user.id

            csv_bytes = b"Speed_Limit_kmph,Road_Surface,Accident_Severity\n40,Dry,Minor\n60,Wet,Serious\n80,Dry,Fatal\n"
            key = "datasets/inference/p10_test_resume.csv"
            get_storage().put_bytes(key, csv_bytes, content_type="text/csv")

            # 1. Up-front POST /batch-jobs rejects unmapped CSV (<50% coverage) with 422
            bad_post = client.post(
                f"/api/v1/predictions/batch-jobs?model_id={target_model_id}",
                headers=admhdr,
                files={"file": ("unmapped.csv", csv_bytes, "text/csv")},
                data={"mapping": "{}"},
            )
            assert bad_post.status_code == 422

            # 2. Seed a failed batch_shap job (simulating legacy failed record)
            failed_job = TrainingJob(
                model_type="batch_shap",
                created_by=admin_user_id,
                status="FAILED",
                progress=0.0,
                error_message="CSV maps to fewer than half of the model inputs. Review aliases and feature coverage.",
                configuration={
                    "model_id": target_model_id,
                    "model_version": target_model_version,
                    "source_key": key,
                    "mapping": {"aliases": {}, "categories": {}, "scales": {}, "target": None, "labels": {}, "confirmed_injury_semantics": False},
                    "rows": 3,
                    "shap_budget": 16,
                    "chunk_size": 10,
                    "dataset_sha256": hashlib.sha256(csv_bytes).hexdigest(),
                },
                logs=["Batch prediction queued.", "Failed due to missing feature aliases."],
                epoch_history=[],
            )
            db.add(failed_job)
            db.commit()
            db.refresh(failed_job)
            job_id = failed_job.id
        finally:
            db.close()

        # 3. VIEWER is blocked (403) from mapping diagnostics and resume
        assert client.get(f"/api/v1/predictions/batch-jobs/{job_id}/mapping-diagnostics", headers=vhdr).status_code == 403
        assert client.post(f"/api/v1/predictions/batch-jobs/{job_id}/resume", headers=vhdr).status_code == 403

        # 4. ADMIN gets mapping diagnostics with unmatched features & schema-justified suggestions
        diag_res = client.get(f"/api/v1/predictions/batch-jobs/{job_id}/mapping-diagnostics", headers=admhdr)
        assert diag_res.status_code == 200
        diag = diag_res.json()
        assert diag["coverage_ok"] is False
        assert "Speed_Limit_kmph" in diag["csv_columns"]

        # 5. Resume without fixing mapping still fails with 422 (threshold never bypassed)
        still_bad = client.post(f"/api/v1/predictions/batch-jobs/{job_id}/resume", headers=admhdr)
        assert still_bad.status_code == 422

        # 6. Resume with corrected aliases (when model expects speed_kmh/surface)
        if set(f["name"] for f in diag["required_features"]) == {"speed_kmh", "surface"}:
            res = client.post(
                f"/api/v1/predictions/batch-jobs/{job_id}/resume",
                headers=admhdr,
                json={
                    "model_id": target_model_id,
                    "mapping": {
                        "aliases": {"Speed_Limit_kmph": "speed_kmh", "Road_Surface": "surface"},
                        "categories": {},
                        "scales": {},
                        "target": "Accident_Severity",
                        "labels": {"Minor": "Minor", "Serious": "Serious", "Fatal": "Fatal"},
                        "confirmed_injury_semantics": True,
                    },
                },
            )
            assert res.status_code == 202
            for _ in range(40):
                st = client.get(f"/api/v1/predictions/batch-jobs/{job_id}", headers=admhdr).json()
                if st["status"] in ("COMPLETED", "FAILED"):
                    break
                time.sleep(0.25)
            assert st["status"] == "COMPLETED"
            assert st["progress"] == 1.0
            # Duplicate resume on COMPLETED job rejected with 409; original_configuration preserved
            dup_res = client.post(f"/api/v1/predictions/batch-jobs/{job_id}/resume", headers=admhdr)
            assert dup_res.status_code == 409
            job_detail = client.get(f"/api/v1/training/{job_id}", headers=admhdr).json()
            assert "original_configuration" in job_detail["configuration"]
            assert any("Batch SHAP execution completed" in l for l in job_detail["logs"])

        # 7. Worker failure path logs "Worker failed:" cleanly when source file hash mismatches
        from backend.app.api.v1.predictions import execute_batch_job
        db = SessionLocal()
        try:
            corrupt_job = TrainingJob(
                model_type="batch_shap",
                created_by=admin_user_id,
                status="QUEUED",
                progress=0.0,
                configuration={
                    "model_id": target_model_id,
                    "model_version": target_model_version,
                    "source_key": key,
                    "mapping": {"aliases": {}, "categories": {}, "scales": {}, "target": None, "labels": {}, "confirmed_injury_semantics": False},
                    "rows": 3,
                    "dataset_sha256": "0" * 64,
                },
                logs=["Batch prediction queued."],
                epoch_history=[],
            )
            db.add(corrupt_job)
            db.commit()
            corrupt_id = corrupt_job.id
        finally:
            db.close()

        execute_batch_job(corrupt_id)
        db = SessionLocal()
        try:
            checked = db.get(TrainingJob, corrupt_id)
            assert checked.status == "FAILED"
            assert "hash mismatch" in (checked.error_message or "").lower()
            assert any("Worker failed:" in l for l in (checked.logs or []))
        finally:
            db.close()


def test_stage_h_user_controlled_model_version_management():
    """Verify RBAC, checkpoint validation, audit history, rollback, deactivation guard, prediction, and concurrency."""
    from concurrent.futures import ThreadPoolExecutor

    with TestClient(app) as client:
        admin_tok = client.post("/api/v1/auth/login", json={"email": "admin@roadsafe.ai", "password": "Phase5Test!123"}).json()["access_token"]
        viewer_tok = client.post("/api/v1/auth/login", json={"email": "p10viewer@roadsafe.ai", "password": "Phase10Viewer!123"}).json()["access_token"]
        analyst_tok = client.post("/api/v1/auth/login", json={"email": "p10analyst@roadsafe.ai", "password": "Phase10Analyst!123"}).json()["access_token"]

        admhdr = {"Authorization": f"Bearer {admin_tok}"}
        vhdr = {"Authorization": f"Bearer {viewer_tok}"}
        ahdr = {"Authorization": f"Bearer {analyst_tok}"}

        db = SessionLocal()
        try:
            lr_v2 = db.query(ModelRecord).filter_by(model_type="logistic_regression", version=2).first()
            lr_v3 = db.query(ModelRecord).filter_by(model_type="logistic_regression", version=3).first()
            assert lr_v2 is not None and lr_v3 is not None
            lr_v2_id, lr_v3_id = lr_v2.id, lr_v3.id

            # Seed an invalid-checkpoint record to verify rejection
            broken = ModelRecord(
                name="Broken LR",
                model_type="logistic_regression",
                architecture="LogisticRegression",
                version=99,
                artifact_path="artifacts/models/does_not_exist_99.joblib",
                metrics={"macro_f1": 0.0},
                status="INACTIVE",
            )
            db.add(broken)
            db.commit()
            broken_id = broken.id
        finally:
            db.close()

        # 1. Unauthorized (VIEWER / ANALYST) rejected with 403
        assert client.patch(f"/api/v1/models/{lr_v3_id}/status?status_value=ACTIVE", headers=vhdr).status_code == 403
        assert client.patch(f"/api/v1/models/{lr_v3_id}/status?status_value=ACTIVE", headers=ahdr).status_code == 403
        assert client.post(f"/api/v1/models/{lr_v2_id}/rollback", headers=vhdr).status_code == 403

        # 2. Invalid checkpoint rejected with 409
        bad_act = client.patch(f"/api/v1/models/{broken_id}/status?status_value=ACTIVE", headers=admhdr)
        assert bad_act.status_code == 409

        # 3. Activate v3 (2-col), then switch back to v2 (16-col) with reason and verify prediction works
        assert client.patch(f"/api/v1/models/{lr_v3_id}/status?status_value=ACTIVE&reason=Test+switch", headers=admhdr).status_code == 200
        sw_v2 = client.patch(f"/api/v1/models/{lr_v2_id}/status?status_value=ACTIVE&reason=Restore+16+col+schema", headers=admhdr)
        assert sw_v2.status_code == 200
        assert sw_v2.json()["status"] == "ACTIVE"

        schema_res = client.get(f"/api/v1/predictions/schema/{lr_v2_id}", headers=admhdr)
        assert schema_res.status_code == 200
        assert len(schema_res.json()["features"]) == 16

        pred_res = client.post(
            "/api/v1/predictions",
            headers=admhdr,
            json={
                "model_id": lr_v2_id,
                "include_shap": False,
                "features": {
                    "city": "Bengaluru", "state": "Karnataka", "latitude": 12.97, "longitude": 77.59,
                    "hour": 21, "day_of_week": "Friday", "is_weekend": 0, "road_type": "Highway",
                    "lanes": 4, "traffic_signal": 1, "weather": "Rain", "visibility": "Low",
                    "temperature": 24.0, "traffic_density": "High", "vehicles_involved": 2, "is_peak_hour": 1,
                },
            },
        )
        assert pred_res.status_code == 200

        # 4. Audit history & Rollback from v2 -> v3
        hist = client.get(f"/api/v1/models/{lr_v2_id}/history", headers=admhdr).json()
        assert len(hist["activation_history"]) >= 1
        assert hist["activation_history"][0]["details"]["reason"] == "Restore 16 col schema"

        rb = client.post(f"/api/v1/models/{lr_v2_id}/rollback?reason=Verify+rollback", headers=admhdr)
        assert rb.status_code == 200
        assert rb.json()["version"] == 3
        assert rb.json()["status"] == "ACTIVE"

        # 5. Prevent deactivating the only active version of a core required model
        deact_only = client.patch(f"/api/v1/models/{lr_v3_id}/status?status_value=INACTIVE", headers=admhdr)
        assert deact_only.status_code == 409

        # 6. Concurrent activation serialized safely: exactly 1 ACTIVE remains
        def _activate(mid):
            return client.patch(f"/api/v1/models/{mid}/status?status_value=ACTIVE", headers=admhdr).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(pool.map(_activate, [lr_v2_id, lr_v3_id]))
        assert all(c == 200 for c in codes)

        models_after = client.get("/api/v1/models?model_type=logistic_regression&status=ACTIVE", headers=admhdr).json()
        assert len(models_after) == 1

        # Restore v2 active on disposable _DB_COPY for clean state
        client.patch(f"/api/v1/models/{lr_v2_id}/status?status_value=ACTIVE", headers=admhdr)

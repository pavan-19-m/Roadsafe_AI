"""Tests for Phase 2 Automatic Report Generation Studio."""

import io
import os
import tempfile
from pathlib import Path
import pytest
from docx import Document
from fastapi.testclient import TestClient

_TMP_DIR = Path(tempfile.mkdtemp(prefix="roadsafe-report-studio-"))
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_DIR / 'test_studio.db').as_posix()}"
os.environ["LOCAL_STORAGE_DIR"] = str(_TMP_DIR / "storage")
os.environ["USE_CELERY_BROKER"] = "false"

from backend.app.db.base import Base  # noqa: E402
from backend.app.db.models import Dataset, ImageAnalysis, ModelRecord, Prediction, TrainingJob, User  # noqa: E402
from backend.app.db import session as db_session  # noqa: E402
from backend.app.db.session import SessionLocal  # noqa: E402
from backend.app.main import app  # noqa: E402
from backend.app.security.auth import hash_password  # noqa: E402
from backend.app.services.report_studio import REPORT_CATEGORIES  # noqa: E402
from backend.app.storage.factory import get_storage  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def _isolate_report_studio_runtime():
    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_DIR / 'test_studio.db').as_posix()}"
    os.environ["LOCAL_STORAGE_DIR"] = str(_TMP_DIR / "storage")
    os.environ["USE_CELERY_BROKER"] = "false"
    db_session.rebind_engine()


def _setup_users():
    Base.metadata.drop_all(bind=db_session.engine)
    Base.metadata.create_all(bind=db_session.engine)
    db = SessionLocal()
    try:
        admin = User(email="admin@roadsafe.ai", full_name="Admin", password_hash=hash_password("Pass123!@#"), role="ADMIN")
        viewer = User(email="viewer@roadsafe.ai", full_name="Viewer", password_hash=hash_password("Pass123!@#"), role="VIEWER")
        db.add_all([admin, viewer])
        db.commit()
        db.refresh(admin)
        return admin.id
    finally:
        db.close()


def _login(client: TestClient, email: str):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "Pass123!@#"})
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_report_studio_empty_data_and_rbac():
    _setup_users()
    with TestClient(app) as client:
        admin_hdr = _login(client, "admin@roadsafe.ai")
        viewer_hdr = _login(client, "viewer@roadsafe.ai")

        # Categories endpoint
        cat_res = client.get("/api/v1/reports/categories", headers=viewer_hdr)
        assert cat_res.status_code == 200
        body = cat_res.json()
        assert len(body["categories"]) == 11
        assert body["available_sources"]["datasets_count"] == 0

        # VIEWER cannot generate
        forbid = client.post("/api/v1/reports", json={"report_type": "complete_system"}, headers=viewer_hdr)
        assert forbid.status_code == 403

        # Missing/empty data does not crash or fabricate metrics
        gen = client.post("/api/v1/reports", json={"report_type": "complete_system"}, headers=admin_hdr)
        assert gen.status_code == 201
        rep_id = gen.json()["id"]

        detail = client.get(f"/api/v1/reports/{rep_id}", headers=viewer_hdr)
        assert detail.status_code == 200
        assert "No datasets are currently registered" in detail.json()["content"]


def test_all_categories_populated_exports_and_history():
    admin_id = _setup_users()
    storage = get_storage()
    overlay_key = "images/gradcam/test_overlay.png"
    # Minimal 1x1 PNG
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), (224, 79, 69)).save(buf, format="PNG")
    storage.put_bytes(overlay_key, buf.getvalue(), content_type="image/png")

    db = SessionLocal()
    try:
        ds = Dataset(
            name="Bengaluru_SYNTHETIC_Test.csv",
            file_path="datasets/synth.csv",
            file_hash="abc123" * 10 + "abcd",
            file_size=1024,
            row_count=500,
            column_count=20,
            column_schema={"hour": "int64"},
            target_column="accident_severity",
            selected_features=["hour"],
            quality_summary={},
            is_synthetic=True,
            status="VALIDATED",
            owner_id=admin_id,
        )
        db.add(ds)
        db.flush()

        m = ModelRecord(
            name="Proposed HAKA",
            model_type="haka",
            architecture="Autoencoder+Attention+KAN",
            version=1,
            feature_names=["hour"],
            artifact_path="artifacts/models/haka_test.pt",
            configuration={},
            metrics={"accuracy": 0.5417, "macro_f1": 0.2586, "weighted_f1": 0.4093, "test_samples": 3000},
            random_seed=42,
            status="ACTIVE",
        )
        db.add(m)
        db.flush()

        p = Prediction(
            model_id=m.id,
            model_name="Proposed HAKA",
            input_data={"hour": 22},
            predicted_class="Serious",
            probabilities={"Minor": 0.2, "Serious": 0.55, "Fatal": 0.25},
            explanation_data={"contributions": [{"feature": "hour", "shap_value": 0.14}]},
            created_by=admin_id,
        )
        ia = ImageAnalysis(
            original_filename="scene.jpg",
            image_path="images/uploads/scene.jpg",
            model_id=m.id,
            predicted_class="Accident",
            target_class_explained="Accident",
            confidence=0.91,
            probabilities={"Accident": 0.91, "Non_Accident": 0.09},
            gradcam_heatmap_path=overlay_key,
            gradcam_overlay_path=overlay_key,
            target_layer="layer4[-1]",
            task_type="accident_scene",
            object_detections=[{"label": "car", "score": 0.88}],
            created_by=admin_id,
        )
        job = TrainingJob(
            dataset_id=ds.id,
            model_type="haka",
            configuration={},
            status="COMPLETED",
            progress=1.0,
            logs=["Done"],
            epoch_history=[{"model_type": "haka", "epoch": 1, "train_loss": 1.1, "val_loss": 1.05},
                           {"model_type": "haka", "epoch": 2, "train_loss": 0.95, "val_loss": 0.92}],
            created_by=admin_id,
        )
        db.add_all([p, ia, job])
        db.commit()
    finally:
        db.close()

    with TestClient(app) as client:
        hdr = _login(client, "admin@roadsafe.ai")

        # Test all 11 categories generate cleanly
        complete_id = None
        for cat in REPORT_CATEGORIES:
            r = client.post("/api/v1/reports", json={"report_type": cat.id}, headers=hdr)
            assert r.status_code == 201, f"Category {cat.id} failed: {r.text}"
            if cat.id == "complete_system":
                complete_id = r.json()["id"]

        assert complete_id is not None
        detail = client.get(f"/api/v1/reports/{complete_id}", headers=hdr).json()
        assert "0.5417" in detail["content"]
        assert "SYNTHETIC" in detail["content"]
        assert "model_comparison" in detail["summary_data"]["chart_keys"]

        # Chart endpoint works
        chart_res = client.get(f"/api/v1/reports/{complete_id}/charts/model_comparison", headers=hdr)
        assert chart_res.status_code == 200
        assert chart_res.content[:4] == b"\x89PNG"

        # Export PDF
        pdf_res = client.get(f"/api/v1/reports/{complete_id}/download?format=pdf", headers=hdr)
        assert pdf_res.status_code == 200
        assert pdf_res.content[:4] == b"%PDF"

        # Export DOCX
        docx_res = client.get(f"/api/v1/reports/{complete_id}/download?format=docx", headers=hdr)
        assert docx_res.status_code == 200
        doc = Document(io.BytesIO(docx_res.content))
        full_text = "\n".join(par.text for par in doc.paragraphs)
        assert "Complete RoadSafe AI System" in full_text

        # Export MD and CSV
        md_res = client.get(f"/api/v1/reports/{complete_id}/download?format=md", headers=hdr)
        assert md_res.status_code == 200
        csv_res = client.get(f"/api/v1/reports/{complete_id}/download?format=csv", headers=hdr)
        assert csv_res.status_code == 200
        assert "Proposed HAKA" in csv_res.text

        # History search & filter
        hist = client.get("/api/v1/reports?report_type=complete_system&q=Complete", headers=hdr)
        assert hist.status_code == 200
        assert len(hist.json()) >= 1

        # Async generation
        async_res = client.post("/api/v1/reports/generate-async", json={"report_type": "haka_analysis"}, headers=hdr)
        assert async_res.status_code == 202
        job_id = async_res.json()["job_id"]
        import time
        for _ in range(20):
            jr = client.get(f"/api/v1/reports/jobs/{job_id}", headers=hdr).json()
            if jr["status"] == "COMPLETED":
                assert jr["report_id"]
                break
            time.sleep(0.1)
        else:
            raise AssertionError("Async report job did not complete in time")

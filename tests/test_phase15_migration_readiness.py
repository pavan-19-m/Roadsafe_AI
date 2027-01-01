"""Phase 15: Existing database migration readiness test on a disposable pre-migration (0001) database."""

from __future__ import annotations

import multiprocessing
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.preprocessing import StandardScaler
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from backend.app.core.config import get_settings
from backend.app.db import session as db_session
from backend.app.db.models import AuditLog, ModelRecord, User
from backend.app.main import app
from backend.app.security.auth import create_access_token, hash_password


def _seed_joblib_artifacts(storage_dir: Path, name: str) -> tuple[str, str]:
    art_dir = storage_dir / "artifacts" / "models"
    art_dir.mkdir(parents=True, exist_ok=True)
    art_rel = f"artifacts/models/{name}.joblib"
    prep_rel = f"artifacts/models/{name}_prep.joblib"

    df = pd.DataFrame({"speed_kmh": [1.0, 2.0, 3.0, 4.0], "vehicles_involved": [2.0, 3.0, 4.0, 5.0]})
    y = np.array([0, 1, 2, 0])
    pre = ColumnTransformer([("num", StandardScaler(), ["speed_kmh", "vehicles_involved"])])
    pre.fit(df)
    X_t = pre.transform(df).astype(np.float32)
    clf = DummyClassifier(strategy="most_frequent").fit(X_t, y)

    joblib.dump(clf, storage_dir / art_rel)
    joblib.dump(
        {
            "preprocessor": pre,
            "raw_feature_cols": ["speed_kmh", "vehicles_involved"],
            "numeric_cols": ["speed_kmh", "vehicles_involved"],
            "feature_names": ["speed_kmh", "vehicles_involved"],
            "background_sample": X_t,
        },
        storage_dir / prep_rel,
    )
    return art_rel, prep_rel


def _mp_activate(db_url: str, storage_dir: str, model_id: str, admin_id: str, admin_email: str, q) -> None:
    import os

    os.environ["DATABASE_URL"] = db_url
    os.environ["LOCAL_STORAGE_DIR"] = storage_dir
    os.environ["APP_ENV"] = "development"
    os.environ["JWT_SECRET_KEY"] = "test-phase15-secret-key-32-chars-minimum"
    os.environ["CSRF_SECRET_KEY"] = "test-phase15-csrf-key-32-chars-minimum"

    db_session.rebind_engine()
    token = create_access_token(admin_id, "ADMIN", admin_email)
    with TestClient(app) as client:
        res = client.patch(
            f"/api/v1/models/{model_id}/status",
            params={"status_value": "ACTIVE", "reason": "phase15-mp-concurrency"},
            headers={"Authorization": f"Bearer {token}"},
        )
        q.put((model_id, res.status_code))


def test_disposable_pre_migration_db_migration_readiness(tmp_path: Path, monkeypatch):
    repo_root = Path(__file__).resolve().parents[1]
    disp_db = tmp_path / "roadsafe_v2_pre_migration.db"
    disp_storage = tmp_path / "storage_objects"
    disp_storage.mkdir(parents=True, exist_ok=True)

    db_url = f"sqlite:///{disp_db.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(disp_storage))
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-phase15-secret-key-32-chars-minimum")
    monkeypatch.setenv("CSRF_SECRET_KEY", "test-phase15-csrf-key-32-chars-minimum")
    get_settings.cache_clear()

    cfg = Config(str(repo_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(repo_root / "backend" / "alembic"))

    # 1. Construct a disposable pre-migration database at revision 0001_baseline
    command.upgrade(cfg, "0001_baseline")
    eng = db_session.rebind_engine()

    art1, prep1 = _seed_joblib_artifacts(disp_storage, "gb_v1")
    art2, prep2 = _seed_joblib_artifacts(disp_storage, "gb_v2")

    with db_session.SessionLocal() as db:
        admin = User(
            email="phase15-admin@roadsafe.ai",
            full_name="Phase 15 Admin",
            password_hash=hash_password("Phase15Admin!123"),
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.flush()
        admin_id, admin_email = admin.id, admin.email

        gb_v1 = ModelRecord(
            name="Gradient Boosting",
            model_type="gradient_boosting",
            architecture="HistGradientBoostingClassifier",
            version=1,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art1,
            preprocessing_path=prep1,
            status="ACTIVE",
        )
        gb_v2 = ModelRecord(
            name="Gradient Boosting",
            model_type="gradient_boosting",
            architecture="HistGradientBoostingClassifier",
            version=2,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="ACTIVE",
        )
        kan_v1 = ModelRecord(
            name="Standalone KAN",
            model_type="standalone_kan",
            architecture="StandaloneKAN",
            version=1,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art1,
            preprocessing_path=prep1,
            status="ACTIVE",
        )
        kan_v2 = ModelRecord(
            name="Standalone KAN",
            model_type="standalone_kan",
            architecture="StandaloneKAN",
            version=2,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="ACTIVE",
        )
        db.add_all([gb_v1, gb_v2, kan_v1, kan_v2])
        db.commit()
        gb_v1_id, gb_v2_id, kan_v1_id = gb_v1.id, gb_v2.id, kan_v1.id

    # 2. Starting with duplicate active versions, migration 0002 MUST be blocked
    with pytest.raises(RuntimeError, match="gradient_boosting \\(2 active\\), standalone_kan \\(2 active\\)"):
        command.upgrade(cfg, "0002_model_active_unique_index")

    with eng.connect() as conn:
        dups = conn.execute(
            text(
                "SELECT model_type, COUNT(*) FROM models WHERE status='ACTIVE' "
                "GROUP BY model_type HAVING COUNT(*) > 1 ORDER BY model_type"
            )
        ).fetchall()
        assert [(r[0], r[1]) for r in dups] == [("gradient_boosting", 2), ("standalone_kan", 2)]

    # 3. Resolve duplicates explicitly as ADMIN through the API
    headers = {"Authorization": f"Bearer {create_access_token(admin_id, 'ADMIN', admin_email)}"}
    with TestClient(app) as client:
        r1 = client.patch(
            f"/api/v1/models/{gb_v1_id}/status",
            params={"status_value": "INACTIVE", "reason": "Resolve duplicate active GB v1 before migration"},
            headers=headers,
        )
        assert r1.status_code == 200, r1.text
        r2 = client.patch(
            f"/api/v1/models/{kan_v1_id}/status",
            params={"status_value": "INACTIVE", "reason": "Resolve duplicate active KAN v1 before migration"},
            headers=headers,
        )
        assert r2.status_code == 200, r2.text

    # 4 & 5. Apply migration 0002 and verify uq_models_active_per_type index exists & enforces uniqueness
    command.upgrade(cfg, "0002_model_active_unique_index")
    with eng.connect() as conn:
        idx = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='index' AND name='uq_models_active_per_type'")
        ).fetchone()
        assert idx is not None

    with db_session.SessionLocal() as db:
        with pytest.raises(IntegrityError):
            db.execute(text("UPDATE models SET status='ACTIVE' WHERE id = :id"), {"id": gb_v1_id})
            db.commit()
        db.rollback()

    # 6. Test concurrent activation & rollback on the migrated disposable DB
    ctx = multiprocessing.get_context("spawn")
    q = ctx.Queue()
    procs = [
        ctx.Process(target=_mp_activate, args=(db_url, str(disp_storage), mid, admin_id, admin_email, q))
        for mid in (gb_v1_id, gb_v2_id)
    ]
    for p in procs:
        p.start()
    for p in procs:
        p.join(timeout=30)
        assert p.exitcode == 0

    outcomes = [q.get(timeout=5) for _ in (gb_v1_id, gb_v2_id)]
    assert all(code in (200, 409) for _, code in outcomes), outcomes

    with TestClient(app) as client:
        with db_session.SessionLocal() as db:
            active_gb = db.query(ModelRecord).filter_by(model_type="gradient_boosting", status="ACTIVE").all()
            assert len(active_gb) == 1
            active_id = active_gb[0].id
        rb = client.post(
            f"/api/v1/models/{active_id}/rollback",
            params={"reason": "Verify rollback after migration"},
            headers=headers,
        )
        assert rb.status_code == 200, rb.text

    with db_session.SessionLocal() as db:
        assert db.query(AuditLog).filter(AuditLog.action.in_(["MODEL_STATUS_CHANGE", "MODEL_ROLLBACK"])).count() >= 3
    eng.dispose()

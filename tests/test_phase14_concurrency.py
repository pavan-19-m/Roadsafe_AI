"""Phase 14: Database-level model activation safety, atomic transactions, and multi-process concurrency tests."""

from __future__ import annotations

import multiprocessing
import os
from pathlib import Path
from unittest.mock import patch

import joblib
import numpy as np
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.preprocessing import StandardScaler
from sqlalchemy import create_engine, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.schema import CreateIndex

from backend.app.db import session as db_session
from backend.app.db.base import Base
from backend.app.db.models import AuditLog, ModelRecord, User
from backend.app.main import app
from backend.app.security.auth import create_access_token, hash_password
from backend.app.services.model_service import resolve_model_record


def _seed_dummy_lr_artifacts(storage_dir: Path, name: str) -> tuple[str, str]:
    art_dir = storage_dir / "artifacts" / "models"
    art_dir.mkdir(parents=True, exist_ok=True)
    art_rel = f"artifacts/models/{name}.joblib"
    prep_rel = f"artifacts/models/{name}_prep.joblib"

    import pandas as pd

    X = np.array([[1.0, 2.0], [2.0, 3.0], [3.0, 4.0], [4.0, 5.0]], dtype=np.float32)
    y = np.array([0, 1, 2, 0])
    clf = DummyClassifier(strategy="most_frequent")
    pre = ColumnTransformer([("num", StandardScaler(), ["speed_kmh", "vehicles_involved"])])
    df = pd.DataFrame({"speed_kmh": [1.0, 2.0, 3.0, 4.0], "vehicles_involved": [2.0, 3.0, 4.0, 5.0]})
    pre.fit(df)
    X_t = pre.transform(df).astype(np.float32)
    clf.fit(X_t, y)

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


def _mp_activate_worker(db_url: str, storage_dir: str, model_id: str, admin_id: str, out_queue) -> None:
    """Separate OS process worker that attempts to activate a model via the FastAPI route."""
    os.environ["DATABASE_URL"] = db_url
    os.environ["LOCAL_STORAGE_DIR"] = storage_dir
    os.environ["APP_ENV"] = "development"
    os.environ["JWT_SECRET_KEY"] = "test-phase14-secret-key-32-chars-minimum"
    os.environ["CSRF_SECRET_KEY"] = "test-phase14-csrf-key-32-chars-minimum"

    db_session.rebind_engine()
    token = create_access_token(admin_id, "ADMIN", "mp-admin@roadsafe.ai")
    headers = {"Authorization": f"Bearer {token}"}
    with TestClient(app) as client:
        resp = client.patch(
            f"/api/v1/models/{model_id}/status",
            params={"status_value": "ACTIVE", "reason": f"mp-worker-{model_id[:6]}"},
            headers=headers,
        )
        out_queue.put((model_id, resp.status_code, resp.text))


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "phase14.db"
    storage_dir = tmp_path / "storage"
    storage_dir.mkdir(parents=True, exist_ok=True)
    db_url = f"sqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(storage_dir))
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-phase14-secret-key-32-chars-minimum")
    monkeypatch.setenv("CSRF_SECRET_KEY", "test-phase14-csrf-key-32-chars-minimum")

    eng = db_session.rebind_engine()
    Base.metadata.create_all(bind=eng)
    created = db_session.ensure_active_model_unique_index(eng)
    assert created is True

    yield db_url, storage_dir, eng
    eng.dispose()


def test_db_partial_unique_index_blocks_duplicate_active_rows(isolated_env):
    _, storage_dir, _ = isolated_env
    art1, prep1 = _seed_dummy_lr_artifacts(storage_dir, "lr1")
    art2, prep2 = _seed_dummy_lr_artifacts(storage_dir, "lr2")

    with db_session.SessionLocal() as db:
        m1 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=1,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art1,
            preprocessing_path=prep1,
            status="ACTIVE",
        )
        m2 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=2,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="ACTIVE",
        )
        db.add(m1)
        db.commit()
        db.add(m2)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

        # Multiple INACTIVE versions of the same model_type are allowed
        m2.status = "INACTIVE"
        m3 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=3,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="INACTIVE",
        )
        db.add_all([m2, m3])
        db.commit()


def test_alembic_0002_upgrade_downgrade_and_postgresql_ddl(tmp_path: Path, monkeypatch):
    from backend.app.core.config import get_settings

    db_file = tmp_path / "alembic_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    get_settings.cache_clear()

    repo_root = Path(__file__).resolve().parents[1]
    cfg = Config(str(repo_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(repo_root / "backend" / "alembic"))

    command.upgrade(cfg, "0001_baseline")
    command.upgrade(cfg, "0002_model_active_unique_index")

    eng = create_engine(db_url)
    with eng.connect() as conn:
        idx = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='index' AND name='uq_models_active_per_type'")
        ).fetchone()
        assert idx is not None

    # Verify duplicate ACTIVE rows fail loudly without modifying existing states
    command.downgrade(cfg, "0001_baseline")
    with eng.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO models (id, name, model_type, architecture, version, feature_names, artifact_path, configuration, metrics, random_seed, status, created_at) "
                "VALUES ('id1', 'LR', 'logistic_regression', 'LR', 1, '[]', 'a.joblib', '{}', '{}', 42, 'ACTIVE', '2026-01-01 00:00:00'), "
                "('id2', 'LR', 'logistic_regression', 'LR', 2, '[]', 'b.joblib', '{}', '{}', 42, 'ACTIVE', '2026-01-01 00:00:00')"
            )
        )
    with pytest.raises(RuntimeError, match="pre-existing duplicate ACTIVE models"):
        command.upgrade(cfg, "0002_model_active_unique_index")
    eng.dispose()

    # Verify PostgreSQL partial unique index DDL compiles cleanly
    import sqlalchemy as sa

    tbl = sa.Table("models", sa.MetaData(), sa.Column("model_type", sa.String(64)), sa.Column("status", sa.String(24)))
    pg_idx = sa.Index(
        "uq_models_active_per_type",
        tbl.c.model_type,
        unique=True,
        postgresql_where=sa.text("status = 'ACTIVE'"),
    )
    compiled = str(CreateIndex(pg_idx).compile(dialect=postgresql.dialect()))
    assert "CREATE UNIQUE INDEX uq_models_active_per_type ON models (model_type) WHERE status = 'ACTIVE'" == compiled


def test_multiprocess_concurrent_activation_and_prediction_resolution(isolated_env):
    db_url, storage_dir, _ = isolated_env
    art1, prep1 = _seed_dummy_lr_artifacts(storage_dir, "mp_lr1")
    art2, prep2 = _seed_dummy_lr_artifacts(storage_dir, "mp_lr2")
    art3, prep3 = _seed_dummy_lr_artifacts(storage_dir, "mp_lr3")

    with db_session.SessionLocal() as db:
        admin = User(
            email="mp-admin@roadsafe.ai",
            full_name="MP Admin",
            password_hash=hash_password("Phase14Admin!123"),
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.flush()
        admin_id = admin.id

        m1 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=1,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art1,
            preprocessing_path=prep1,
            status="ACTIVE",
        )
        m2 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=2,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="INACTIVE",
        )
        m3 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=3,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art3,
            preprocessing_path=prep3,
            status="INACTIVE",
        )
        db.add_all([m1, m2, m3])
        db.commit()
        target_ids = [m1.id, m2.id, m3.id]

    ctx = multiprocessing.get_context("spawn")
    q = ctx.Queue()
    procs = [
        ctx.Process(target=_mp_activate_worker, args=(db_url, str(storage_dir), mid, admin_id, q))
        for mid in target_ids
    ]
    for p in procs:
        p.start()
    for p in procs:
        p.join(timeout=30)
        assert p.exitcode == 0

    outcomes = [q.get(timeout=5) for _ in target_ids]
    assert all(code in (200, 409) for _, code, _ in outcomes), outcomes
    assert any(code == 200 for _, code, _ in outcomes), outcomes

    with db_session.SessionLocal() as db:
        active_rows = (
            db.query(ModelRecord)
            .filter(ModelRecord.model_type == "logistic_regression", ModelRecord.status == "ACTIVE")
            .all()
        )
        assert len(active_rows) == 1
        resolved = resolve_model_record(db, model_type="logistic_regression")
        assert resolved.id == active_rows[0].id
        assert resolved.status == "ACTIVE"

        audit_count = (
            db.query(AuditLog)
            .filter(AuditLog.action == "MODEL_STATUS_CHANGE", AuditLog.resource_type == "model")
            .count()
        )
        assert audit_count >= 1


def test_atomic_rollback_and_failed_transaction_recovery(isolated_env):
    _, storage_dir, _ = isolated_env
    art1, prep1 = _seed_dummy_lr_artifacts(storage_dir, "tx_lr1")
    art2, prep2 = _seed_dummy_lr_artifacts(storage_dir, "tx_lr2")

    with db_session.SessionLocal() as db:
        admin = User(
            email="tx-admin@roadsafe.ai",
            full_name="TX Admin",
            password_hash=hash_password("Phase14Admin!123"),
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.flush()
        m1 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=1,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art1,
            preprocessing_path=prep1,
            status="ACTIVE",
        )
        m2 = ModelRecord(
            name="Logistic Regression",
            model_type="logistic_regression",
            architecture="LogisticRegression",
            version=2,
            feature_names=["speed_kmh", "vehicles_involved"],
            artifact_path=art2,
            preprocessing_path=prep2,
            status="INACTIVE",
        )
        db.add_all([m1, m2])
        db.commit()
        admin_id, m1_id, m2_id = admin.id, m1.id, m2.id

    headers = {"Authorization": f"Bearer {create_access_token(admin_id, 'ADMIN', 'tx-admin@roadsafe.ai')}"}
    with TestClient(app) as client:
        # Simulate failure during audit logging -> entire activation must roll back
        with patch("backend.app.api.v1.models.log_audit_event", side_effect=RuntimeError("simulated audit failure")):
            with pytest.raises(RuntimeError, match="simulated audit failure"):
                client.patch(
                    f"/api/v1/models/{m2_id}/status",
                    params={"status_value": "ACTIVE"},
                    headers=headers,
                )

        with db_session.SessionLocal() as db:
            assert db.get(ModelRecord, m1_id).status == "ACTIVE"
            assert db.get(ModelRecord, m2_id).status == "INACTIVE"

        # Normal activation + rollback succeed atomically
        act_res = client.patch(
            f"/api/v1/models/{m2_id}/status",
            params={"status_value": "ACTIVE", "reason": "Promote v2"},
            headers=headers,
        )
        assert act_res.status_code == 200
        assert act_res.json()["status"] == "ACTIVE"

        rb_res = client.post(
            f"/api/v1/models/{m2_id}/rollback",
            params={"reason": "Rollback to v1"},
            headers=headers,
        )
        assert rb_res.status_code == 200
        assert rb_res.json()["id"] == m1_id
        assert rb_res.json()["status"] == "ACTIVE"

        # Prediction resolves the rolled-back active v1 model
        pred_res = client.post(
            "/api/v1/predictions",
            json={
                "model_type": "logistic_regression",
                "include_shap": False,
                "features": {"speed_kmh": 45, "vehicles_involved": 2},
            },
            headers=headers,
        )
        assert pred_res.status_code == 200
        assert pred_res.json()["model_id"] == m1_id

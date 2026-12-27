"""Enforce at most one ACTIVE model per model_type at the database level.

Revision ID: 0002_model_active_unique_index
Revises: 0001_baseline
Create Date: 2026-12-27
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_model_active_unique_index"
down_revision: Union[str, Sequence[str], None] = "0001_baseline"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

INDEX_NAME = "uq_models_active_per_type"


def upgrade() -> None:
    bind = op.get_bind()
    duplicates = bind.execute(
        sa.text(
            "SELECT model_type, COUNT(*) AS cnt "
            "FROM models WHERE status = 'ACTIVE' "
            "GROUP BY model_type HAVING COUNT(*) > 1"
        )
    ).fetchall()
    if duplicates:
        details = ", ".join(f"{row[0]} ({row[1]} active)" for row in duplicates)
        raise RuntimeError(
            f"Cannot create {INDEX_NAME}: pre-existing duplicate ACTIVE models found ({details}). "
            "Deactivate duplicate versions explicitly before re-running this migration."
        )

    op.create_index(
        INDEX_NAME,
        "models",
        ["model_type"],
        unique=True,
        sqlite_where=sa.text("status = 'ACTIVE'"),
        postgresql_where=sa.text("status = 'ACTIVE'"),
    )


def downgrade() -> None:
    op.drop_index(INDEX_NAME, table_name="models")

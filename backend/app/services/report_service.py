"""Research evaluation report generator (delegates to Report Studio engine)."""

from typing import Optional
from sqlalchemy.orm import Session

from ..db.models import Report
from .report_studio import generate_studio_report


def generate_evaluation_report(
    db: Session,
    user_id: Optional[str],
    title: Optional[str] = None,
    report_type: str = "evaluation_summary",
    dataset_id: Optional[str] = None,
) -> Report:
    return generate_studio_report(
        db=db,
        user_id=user_id,
        title=title,
        report_type=report_type,
        dataset_id=dataset_id,
    )

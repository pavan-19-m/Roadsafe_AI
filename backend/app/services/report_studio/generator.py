"""Automatic Report Generation Engine (Report IR + Markdown + Storage)."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from ...db.models import Report
from ...storage.factory import get_storage
from ..audit_service import log_audit_event
from ..dataset_service import dataset_source_kind
from .catalog import resolve_category
from .charts import (
    render_haka_training_curve,
    render_model_comparison_chart,
    render_prediction_distribution_chart,
    render_shap_importance_chart,
)
from .collector import collect_report_data


def _fmt_metric(val: Any) -> str:
    if val is None:
        return "N/A"
    if isinstance(val, float):
        return f"{val:.4f}"
    return str(val)


def _build_section(heading: str, paragraphs: List[str], tables: Optional[List[Dict[str, Any]]] = None, chart_keys: Optional[List[str]] = None) -> Dict[str, Any]:
    return {
        "heading": heading,
        "paragraphs": paragraphs,
        "tables": tables or [],
        "chart_keys": chart_keys or [],
    }


def _ir_to_markdown(ir: Dict[str, Any]) -> str:
    meta = ir["metadata"]
    lines = [
        f"# {meta['title']}",
        "",
        f"- **Report ID:** `{meta['report_id']}`",
        f"- **Category:** {meta['category_name']} (`{meta['category_id']}`)",
        f"- **Generated At (UTC):** {meta['generated_at']}",
        f"- **Provenance Summary:** {meta['provenance_summary']}",
        "",
    ]
    for sec in ir["sections"]:
        lines.extend([f"## {sec['heading']}", ""])
        for p in sec["paragraphs"]:
            lines.extend([p, ""])
        for tbl in sec.get("tables", []):
            headers = tbl["headers"]
            rows = tbl["rows"]
            if headers:
                lines.append("| " + " | ".join(str(h) for h in headers) + " |")
                lines.append("| " + " | ".join(["---"] * len(headers)) + " |")
                for row in rows:
                    lines.append("| " + " | ".join(str(c) for c in row) + " |")
                lines.append("")
        for ck in sec.get("chart_keys", []):
            lines.append(f"*[Embedded Figure: `{ck}`]*")
            lines.append("")
    return "\n".join(lines)


def generate_studio_report(
    db: Session,
    user_id: Optional[str],
    title: Optional[str] = None,
    report_type: str = "model_evaluation",
    dataset_id: Optional[str] = None,
) -> Report:
    spec = resolve_category(report_type)
    report_id = str(uuid.uuid4())
    final_title = (title or "").strip() or spec.default_title
    generated_at = datetime.now(timezone.utc).isoformat()

    data = collect_report_data(db=db, dataset_id=dataset_id)
    storage = get_storage()
    datasets = data["datasets"]
    models = data["active_models"] if data["active_models"] else data["models"]
    predictions = data["predictions"]
    image_analyses = data["image_analyses"]
    training_jobs = data["training_jobs"]
    ablation = data["ablation"]

    synth_count = sum(1 for d in datasets if d.is_synthetic)
    real_count = len(datasets) - synth_count
    provenance_summary = (
        f"{len(datasets)} registered dataset(s): {real_count} real/non-synthetic, "
        f"{synth_count} synthetic (explicitly flagged)."
    )

    # Generate applicable charts from actual saved data
    chart_keys: Dict[str, str] = {}

    def _save_chart(slug: str, png_bytes: Optional[bytes]) -> Optional[str]:
        if not png_bytes:
            return None
        key = f"reports/charts/{report_id[:8]}_{slug}.png"
        storage.put_bytes(key, png_bytes, content_type="image/png")
        chart_keys[slug] = key
        return key

    cat = spec.id
    if cat in ("complete_system", "model_evaluation", "haka_analysis", "severity_prediction"):
        _save_chart("model_comparison", render_model_comparison_chart(models))
    if cat in ("complete_system", "accident_analysis", "severity_prediction"):
        _save_chart("prediction_distribution", render_prediction_distribution_chart(predictions))
    if cat in ("complete_system", "shap_explainability", "severity_prediction", "accident_analysis"):
        _save_chart("shap_importance", render_shap_importance_chart(predictions))
    if cat in ("complete_system", "haka_analysis", "experiment_evaluation"):
        _save_chart("haka_curve", render_haka_training_curve(training_jobs))

    # Attach up to 2 saved Grad-CAM overlays if present in storage
    gradcam_keys: List[str] = []
    if cat in ("complete_system", "gradcam_analysis", "road_hazard", "vehicle_damage", "accident_analysis"):
        for ia in image_analyses:
            if cat == "road_hazard" and "road" not in (ia.task_type or "").lower():
                continue
            if cat == "vehicle_damage" and "damage" not in (ia.task_type or "").lower():
                continue
            if ia.gradcam_overlay_path and storage.exists(ia.gradcam_overlay_path):
                slug = f"gradcam_{ia.id[:8]}"
                chart_keys[slug] = ia.gradcam_overlay_path
                gradcam_keys.append(ia.gradcam_overlay_path)
            if len(gradcam_keys) >= 2:
                break

    sections: List[Dict[str, Any]] = []

    # 1. Executive Summary & Project Overview
    sections.append(_build_section(
        "Executive Summary & Project Overview",
        [
            f"This {spec.name} was automatically compiled from persisted RoadSafe AI Next records without manual editing or fabricated metrics.",
            f"Observed system inventory: {len(datasets)} dataset(s), {len(data['active_models'])} active model(s) ({len(data['models'])} total), "
            f"{len(predictions)} saved tabular prediction(s), {len(image_analyses)} vision/Grad-CAM analysis record(s), and {len(training_jobs)} training/batch job(s).",
            "RoadSafe AI Next integrates tabular severity modeling (HAKA, Standalone KAN, Logistic Regression, HistGradientBoosting), "
            "computer vision (Accident Scene ResNet18, Road Hazard CNN, Vehicle Damage ResNet18, Faster R-CNN), and explainable AI (SHAP & Grad-CAM).",
        ],
    ))

    # 2. Dataset Description & Provenance
    if cat in ("complete_system", "dataset_analysis", "model_evaluation", "accident_analysis", "haka_analysis"):
        ds_rows = [
            [
                d.name,
                f"{d.row_count:,} x {d.column_count}",
                d.target_column,
                "SYNTHETIC" if d.is_synthetic else "REAL / NON-SYNTHETIC",
                dataset_source_kind(d),
                d.file_hash[:12] + "...",
            ]
            for d in datasets
        ]
        sections.append(_build_section(
            "Dataset Description & Provenance",
            [
                provenance_summary,
                "Synthetic datasets are strictly labeled SYNTHETIC and separated from real-world datasets such as the Addis Ababa RTA dataset."
                if datasets else "No datasets are currently registered in the database.",
            ],
            tables=[{
                "title": "Registered Datasets",
                "headers": ["Dataset", "Shape", "Target", "Provenance", "Source Kind", "SHA-256"],
                "rows": ds_rows,
            }] if ds_rows else [],
        ))

    # 3. Model Architecture & Evaluation Metrics
    if cat in ("complete_system", "model_evaluation", "haka_analysis", "severity_prediction", "experiment_evaluation"):
        scoped_models = models
        if cat == "haka_analysis":
            scoped_models = [m for m in data["models"] if "haka" in (m.model_type or "").lower() or "kan" in (m.model_type or "").lower()] or models
        model_rows = []
        for m in scoped_models:
            met = m.metrics or {}
            model_rows.append([
                f"{m.name} (v{m.version})",
                m.model_type,
                m.status,
                _fmt_metric(met.get("accuracy")),
                _fmt_metric(met.get("macro_f1")),
                _fmt_metric(met.get("weighted_f1")),
                _fmt_metric(met.get("test_samples")),
            ])
        sec_charts = []
        if "model_comparison" in chart_keys:
            sec_charts.append(chart_keys["model_comparison"])
        if "haka_curve" in chart_keys and cat in ("complete_system", "haka_analysis"):
            sec_charts.append(chart_keys["haka_curve"])
        sections.append(_build_section(
            "Model Architecture & Evaluation Metrics",
            [
                "Tabular severity models are evaluated on stratified/group-aware holdout splits with preprocessing fit strictly on training folds to prevent data leakage.",
                f"Evaluated {len(scoped_models)} persisted model record(s)." if scoped_models else "No persisted model records were found for this scope.",
            ],
            tables=[{
                "title": "Model Evaluation Summary",
                "headers": ["Model", "Type", "Status", "Accuracy", "Macro-F1", "Weighted-F1", "Test N"],
                "rows": model_rows,
            }] if model_rows else [],
            chart_keys=sec_charts,
        ))

    # 4. HAKA Ablation (when available)
    if cat in ("complete_system", "haka_analysis", "model_evaluation") and isinstance(ablation, dict):
        ab_rows = []
        for k, v in ablation.items():
            if isinstance(v, dict):
                ab_rows.append([
                    k,
                    _fmt_metric(v.get("accuracy")),
                    _fmt_metric(v.get("macro_f1")),
                    _fmt_metric(v.get("weighted_f1")),
                ])
        if ab_rows:
            sections.append(_build_section(
                "HAKA Architecture & Ablation Analysis",
                [
                    "HAKA combines an Autoencoder bottleneck, LatentFeatureAttention, and two B-spline KANLinear layers trained with joint classification and reconstruction loss.",
                ],
                tables=[{
                    "title": "Saved Ablation Benchmarks",
                    "headers": ["Variant", "Accuracy", "Macro-F1", "Weighted-F1"],
                    "rows": ab_rows,
                }],
            ))

    # 5. Accident & Severity Prediction Analysis
    if cat in ("complete_system", "accident_analysis", "severity_prediction"):
        pred_rows = []
        for p in predictions[:20]:
            probs = p.probabilities or {}
            top_prob = max((float(v) for v in probs.values()), default=None) if isinstance(probs, dict) and probs else None
            pred_rows.append([
                p.id[:8],
                p.model_name,
                p.predicted_class,
                _fmt_metric(top_prob),
                str(p.created_at)[:19],
            ])
        sec_charts = [chart_keys["prediction_distribution"]] if "prediction_distribution" in chart_keys else []
        sections.append(_build_section(
            "Accident & Severity Prediction Analysis",
            [
                f"Collected {len(predictions)} saved individual severity prediction(s) and {len(data['batch_shap_summaries'])} completed batch SHAP run(s).",
                "Predictions reflect empirical model outputs on provided features and do not establish causal fault."
                if predictions else "No individual severity predictions have been saved yet.",
            ],
            tables=[{
                "title": "Recent Saved Predictions (up to 20)",
                "headers": ["ID", "Model", "Predicted Class", "Top Probability", "Timestamp"],
                "rows": pred_rows,
            }] if pred_rows else [],
            chart_keys=sec_charts,
        ))

    # 6. SHAP Explainability
    if cat in ("complete_system", "shap_explainability", "severity_prediction", "accident_analysis"):
        shap_count = sum(1 for p in predictions if (p.explanation_data or {}).get("contributions") or (p.explanation_data or {}).get("shap_values"))
        sec_charts = [chart_keys["shap_importance"]] if "shap_importance" in chart_keys else []
        sections.append(_build_section(
            "SHAP Explainability Evidence",
            [
                f"Found {shap_count} prediction(s) with persisted SHAP feature attributions (probability-space KernelExplainer / LinearExplainer with additivity residual <= 1e-4).",
                "Feature attributions quantify local marginal contribution to predicted class probability."
                if shap_count else "No persisted SHAP explanation records were found.",
            ],
            chart_keys=sec_charts,
        ))

    # 7. Grad-CAM, Road Hazard & Vehicle Damage Vision Analysis
    if cat in ("complete_system", "gradcam_analysis", "road_hazard", "vehicle_damage", "accident_analysis"):
        scoped_imgs = image_analyses
        if cat == "road_hazard":
            scoped_imgs = [i for i in image_analyses if "road" in (i.task_type or "").lower() or "hazard" in (i.task_type or "").lower()]
        elif cat == "vehicle_damage":
            scoped_imgs = [i for i in image_analyses if "damage" in (i.task_type or "").lower()]
        img_rows = [
            [
                i.original_filename,
                i.task_type,
                i.predicted_class,
                _fmt_metric(i.confidence),
                i.target_layer,
                str(len(i.object_detections or [])),
            ]
            for i in scoped_imgs[:20]
        ]
        sections.append(_build_section(
            "Grad-CAM & Computer Vision Evidence",
            [
                f"Collected {len(scoped_imgs)} vision analysis record(s) with Grad-CAM localization ({len(gradcam_keys)} overlay figure(s) embedded).",
                "Unsupported forensic claims (e.g., helmet/seatbelt compliance or causal reconstruction) remain marked UNABLE."
                if scoped_imgs else "No vision analysis records were found for this category.",
            ],
            tables=[{
                "title": "Vision & Grad-CAM Analyses",
                "headers": ["Image", "Task", "Prediction", "Confidence", "Grad-CAM Layer", "Detections"],
                "rows": img_rows,
            }] if img_rows else [],
            chart_keys=gradcam_keys,
        ))

    # 8. Experiment History
    if cat in ("complete_system", "experiment_evaluation"):
        job_rows = [
            [j.id[:8], j.model_type, j.status, f"{int((j.progress or 0) * 100)}%", str(j.created_at)[:19]]
            for j in training_jobs[:20]
        ]
        sections.append(_build_section(
            "Experiment History & Training Jobs",
            [
                f"Recorded {len(training_jobs)} training/batch job(s) and {len(data['batch_experiments'])} batch image experiment(s).",
            ],
            tables=[{
                "title": "Recent Jobs",
                "headers": ["Job ID", "Type", "Status", "Progress", "Created"],
                "rows": job_rows,
            }] if job_rows else [],
        ))

    # 9. Limitations, Reliability & Recommendations
    sections.append(_build_section(
        "Limitations, Reliability & Recommendations",
        [
            "1. Dataset Provenance: Synthetic datasets (marked SYNTHETIC) are useful for pipeline verification and stress-testing, not real-world epidemiological inference.",
            "2. Calibration & Class Imbalance: Rare fatal/severe classes require macro-F1, per-class recall, and Brier/ECE calibration monitoring rather than accuracy alone.",
            "3. Decision Support Scope: RoadSafe AI Next outputs probabilistic risk and visual localization cues for human analysts and must not be used as an autonomous legal or safety authority.",
        ],
    ))

    summary_models = [
        {
            "id": m.id,
            "name": m.name,
            "model_type": m.model_type,
            "version": m.version,
            "status": m.status,
            "metrics": m.metrics or {},
            "training_job_id": m.training_job_id,
            "dataset_version_id": m.dataset_version_id,
        }
        for m in models
    ]

    ir = {
        "metadata": {
            "report_id": report_id,
            "title": final_title,
            "category_id": spec.id,
            "category_name": spec.name,
            "generated_at": generated_at,
            "provenance_summary": provenance_summary,
            "source_counts": data["source_counts"],
        },
        "sections": sections,
        "chart_keys": chart_keys,
        "models": summary_models,
    }

    md_bytes = _ir_to_markdown(ir).encode("utf-8")
    md_key = f"reports/{report_id[:12]}_report.md"
    ir_key = f"reports/{report_id[:12]}_ir.json"
    storage.put_bytes(md_key, md_bytes, content_type="text/markdown")
    storage.put_bytes(ir_key, json.dumps(ir, indent=2).encode("utf-8"), content_type="application/json")

    rep = Report(
        id=report_id,
        title=final_title,
        report_type=spec.id,
        format="markdown",
        file_path=md_key,
        summary_data={
            "category": spec.id,
            "category_name": spec.name,
            "report_ir_key": ir_key,
            "chart_keys": chart_keys,
            "source_counts": data["source_counts"],
            "models": summary_models,
            "dataset_id": data["selected_dataset"].id if data["selected_dataset"] else None,
        },
        created_by=user_id,
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)
    log_audit_event(db, "REPORT_GENERATE", "report", user_id=user_id, resource_id=rep.id, details={"category": spec.id})
    return rep

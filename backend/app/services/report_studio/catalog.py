"""Report Studio catalog and category definitions."""

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class ReportCategorySpec:
    id: str
    name: str
    description: str
    default_title: str
    primary_sources: List[str]


REPORT_CATEGORIES: List[ReportCategorySpec] = [
    ReportCategorySpec(
        id="complete_system",
        name="Complete RoadSafe AI System Report",
        description="End-to-end technical dossier combining datasets, all tabular/vision models, SHAP, Grad-CAM, predictions, and experiment history.",
        default_title="Complete RoadSafe AI System Technical Report",
        primary_sources=["datasets", "models", "predictions", "image_analyses", "training_jobs", "ablation"],
    ),
    ReportCategorySpec(
        id="accident_analysis",
        name="Accident Analysis Report",
        description="Comprehensive analysis of recorded accident severity predictions, high-risk scenarios, and scene/hazard investigations.",
        default_title="RoadSafe AI Accident Analysis Report",
        primary_sources=["datasets", "predictions", "image_analyses"],
    ),
    ReportCategorySpec(
        id="severity_prediction",
        name="Severity Prediction Report",
        description="Detailed breakdown of single and batch tabular severity predictions, class probabilities, and confidence distributions.",
        default_title="RoadSafe AI Severity Prediction Report",
        primary_sources=["models", "predictions", "training_jobs"],
    ),
    ReportCategorySpec(
        id="dataset_analysis",
        name="Dataset Analysis Report",
        description="Dataset inventory, schema summary, missingness/quality metrics, and strict real vs. synthetic provenance audit.",
        default_title="RoadSafe AI Dataset Intelligence & Provenance Report",
        primary_sources=["datasets", "dataset_versions"],
    ),
    ReportCategorySpec(
        id="model_evaluation",
        name="Model Evaluation and Comparison Report",
        description="Benchmark comparison across HAKA, Standalone KAN, Logistic Regression, and Gradient Boosting with per-class P/R/F1.",
        default_title="RoadSafe AI Model Evaluation & Comparison Report",
        primary_sources=["models", "datasets", "ablation"],
    ),
    ReportCategorySpec(
        id="haka_analysis",
        name="HAKA Model Analysis Report",
        description="Deep-dive into HAKA (Autoencoder + Latent Attention + KAN) architecture, training history, calibration, and ablation results.",
        default_title="RoadSafe AI HAKA Architecture & Ablation Report",
        primary_sources=["models", "training_jobs", "ablation"],
    ),
    ReportCategorySpec(
        id="shap_explainability",
        name="SHAP Explainability Report",
        description="Global and local SHAP feature attributions, additivity verification, and structured 8-section reasoning summaries.",
        default_title="RoadSafe AI SHAP Explainability Report",
        primary_sources=["predictions", "models", "training_jobs"],
    ),
    ReportCategorySpec(
        id="gradcam_analysis",
        name="Grad-CAM Image Analysis Report",
        description="Visual explainability report combining CNN predictions, Grad-CAM heatmaps/overlays, and Faster R-CNN detections.",
        default_title="RoadSafe AI Grad-CAM Visual Explainability Report",
        primary_sources=["image_analyses", "models"],
    ),
    ReportCategorySpec(
        id="road_hazard",
        name="Road Hazard Analysis Report",
        description="Road surface hazard classification (Plain vs. Pothole) using RoadHazardCNN and conv4 Grad-CAM evidence.",
        default_title="RoadSafe AI Road Hazard Analysis Report",
        primary_sources=["image_analyses", "models"],
    ),
    ReportCategorySpec(
        id="vehicle_damage",
        name="Vehicle Damage Analysis Report",
        description="Vehicle damage severity assessment (Minor, Moderate, Severe) using Vehicle Damage ResNet18 and Grad-CAM.",
        default_title="RoadSafe AI Vehicle Damage Severity Report",
        primary_sources=["image_analyses", "models", "training_jobs"],
    ),
    ReportCategorySpec(
        id="experiment_evaluation",
        name="Experiment Evaluation Report",
        description="Audit of training jobs, batch SHAP jobs, batch image experiments, and reproducibility metadata.",
        default_title="RoadSafe AI Experiment History & Evaluation Report",
        primary_sources=["training_jobs", "batch_image_experiments", "models"],
    ),
]

CATEGORY_MAP: Dict[str, ReportCategorySpec] = {c.id: c for c in REPORT_CATEGORIES}
CATEGORY_ALIASES: Dict[str, str] = {
    "evaluation_summary": "model_evaluation",
}


def resolve_category(report_type: str) -> ReportCategorySpec:
    normalized = CATEGORY_ALIASES.get(report_type, report_type)
    return CATEGORY_MAP.get(normalized, CATEGORY_MAP["model_evaluation"])

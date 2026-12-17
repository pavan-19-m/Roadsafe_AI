"""Automatic Matplotlib chart generator for Report Studio (renders actual saved metrics)."""

import io
from typing import Any, Dict, List, Optional
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


def _fig_to_png(fig: plt.Figure) -> bytes:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=160, bbox_inches="tight")
    plt.close(fig)
    return buf.getvalue()


def render_model_comparison_chart(models: List[Any]) -> Optional[bytes]:
    rows = []
    for m in models:
        met = m.metrics or {}
        acc = met.get("accuracy")
        mf1 = met.get("macro_f1")
        wf1 = met.get("weighted_f1")
        if acc is not None or mf1 is not None:
            rows.append((f"{m.name} v{m.version}", float(acc or 0.0), float(mf1 or 0.0), float(wf1 or 0.0)))
    if not rows:
        return None
    rows = rows[:8]
    labels = [r[0] for r in rows]
    acc_vals = [r[1] for r in rows]
    mf1_vals = [r[2] for r in rows]
    wf1_vals = [r[3] for r in rows]

    x = np.arange(len(labels))
    width = 0.25
    fig, ax = plt.subplots(figsize=(8.5, 4.0))
    ax.bar(x - width, acc_vals, width, label="Accuracy", color="#38BDF8")
    ax.bar(x, mf1_vals, width, label="Macro-F1", color="#E04F45")
    ax.bar(x + width, wf1_vals, width, label="Weighted-F1", color="#22C55E")
    ax.set_ylabel("Score")
    ax.set_title("Persisted Model Evaluation Metrics")
    ax.set_ylim(0, 1.05)
    ax.set_xticks(x)
    ax.set_xticklabels(labels, rotation=22, ha="right", fontsize=8)
    ax.grid(axis="y", alpha=0.25)
    ax.legend()
    return _fig_to_png(fig)


def render_prediction_distribution_chart(predictions: List[Any]) -> Optional[bytes]:
    if not predictions:
        return None
    counts: Dict[str, int] = {}
    for p in predictions:
        cls = str(p.predicted_class or "Unknown")
        counts[cls] = counts.get(cls, 0) + 1
    if not counts:
        return None
    fig, ax = plt.subplots(figsize=(6.5, 3.4))
    classes = list(counts.keys())
    vals = [counts[c] for c in classes]
    colors = ["#22C55E", "#F59E0B", "#E04F45", "#38BDF8"][: len(classes)]
    ax.bar(classes, vals, color=colors)
    ax.set_ylabel("Prediction Count")
    ax.set_title(f"Saved Severity Predictions Distribution (n={len(predictions)})")
    ax.grid(axis="y", alpha=0.25)
    return _fig_to_png(fig)


def render_shap_importance_chart(predictions: List[Any]) -> Optional[bytes]:
    agg: Dict[str, List[float]] = {}
    for p in predictions:
        ed = p.explanation_data or {}
        contribs = ed.get("contributions") or ed.get("top_features") or []
        if isinstance(contribs, list):
            for item in contribs:
                if isinstance(item, dict) and "feature" in item:
                    val = item.get("shap_value", item.get("impact", item.get("contribution", 0.0)))
                    try:
                        agg.setdefault(str(item["feature"]), []).append(abs(float(val)))
                    except (TypeError, ValueError):
                        pass
        elif isinstance(ed.get("shap_values"), dict):
            for k, v in ed["shap_values"].items():
                try:
                    agg.setdefault(str(k), []).append(abs(float(v)))
                except (TypeError, ValueError):
                    pass
    if not agg:
        return None
    ranked = sorted(((k, float(np.mean(vs))) for k, vs in agg.items()), key=lambda t: t[1], reverse=True)[:10]
    ranked.reverse()
    fig, ax = plt.subplots(figsize=(7.5, 4.0))
    ax.barh([r[0] for r in ranked], [r[1] for r in ranked], color="#E04F45")
    ax.set_xlabel("Mean |SHAP Contribution|")
    ax.set_title("Top Saved SHAP Feature Attributions")
    ax.grid(axis="x", alpha=0.25)
    return _fig_to_png(fig)


def render_haka_training_curve(training_jobs: List[Any]) -> Optional[bytes]:
    for job in training_jobs:
        if "haka" in (job.model_type or "").lower() and isinstance(job.epoch_history, list) and job.epoch_history:
            haka_pts = [pt for pt in job.epoch_history if isinstance(pt, dict) and ("haka" in str(pt.get("model_type", "haka")).lower())]
            if len(haka_pts) < 2:
                continue
            epochs = [pt.get("epoch", idx + 1) for idx, pt in enumerate(haka_pts)]
            train_loss = [pt.get("train_loss") for pt in haka_pts]
            val_loss = [pt.get("val_loss") for pt in haka_pts]
            if not any(v is not None for v in train_loss):
                continue
            fig, ax = plt.subplots(figsize=(7.5, 3.6))
            ax.plot(epochs, train_loss, label="Train Loss", color="#38BDF8", marker="o", markersize=3)
            if any(v is not None for v in val_loss):
                ax.plot(epochs, val_loss, label="Val Loss", color="#E04F45", marker="s", markersize=3)
            ax.set_xlabel("Epoch")
            ax.set_ylabel("Loss")
            ax.set_title(f"HAKA Training Curve (Job {job.id[:8]})")
            ax.grid(alpha=0.25)
            ax.legend()
            return _fig_to_png(fig)
    return None

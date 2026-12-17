# III. Problem Statement and Objectives

Given a pre-crash structured record $x \in \mathbb{R}^{D_0}$ (temporal, road geometry, weather, lighting, and vehicle count attributes) and/or a roadside/vehicle image $I \in \mathbb{R}^{H \times W \times 3}$, the objective is to predict accident severity $y \in \{\text{Minor}, \text{Serious}, \text{Fatal}\}$, scene/hazard/damage categories, and verifiable explanations without leaking post-outcome variables.

Specific objectives are:
1. **Leakage-Free Tabular Pipeline:** Strip post-outcome columns (e.g., `Number_of_casualties`, `Casualty_severity`, `Cause_of_accident`) and fit imputation, scaling, and encoding strictly on the training split.
2. **Balanced Benchmark Suite:** Evaluate HAKA, Standalone KAN, Logistic Regression, and HistGradientBoostingClassifier using Macro-F1 alongside Accuracy and Weighted-F1 to expose minority-class behavior.
3. **Multimodal Vision & Localization:** Preserve Accident Scene ResNet18, Road Hazard CNN, Vehicle Damage ResNet18, and Faster R-CNN with Grad-CAM visual grounding.
4. **Provenance & Reporting Integrity:** Explicitly separate synthetic stress-test datasets from real-world data and automate reproducible PDF, DOCX, Markdown, and CSV reporting.

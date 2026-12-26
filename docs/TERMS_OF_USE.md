# Terms of Use — RoadSafe AI Next

## 1. Research & Decision-Support Scope
RoadSafe AI Next is an academic and analytical decision-support platform for road accident severity analysis, computer vision inspection, and explainable AI (SHAP and Grad-CAM) reporting.

## 2. No Safety-Critical or Legal Certification
- Model outputs (HAKA, Standalone KAN, Logistic Regression, HistGradientBoostingClassifier, Accident Scene CNN, Road Hazard CNN, Vehicle Damage ResNet18, and Faster R-CNN) are analytical estimates and **must not** be used as the sole basis for emergency dispatch, legal liability, insurance adjudication, or autonomous vehicle control.
- Bundled tabular datasets include synthetic datasets (`is_synthetic = 1`) and the Addis Ababa Road Traffic Accident dataset (`data/rta_dataset_raw.csv`). Users must not represent synthetic model evaluations as independent real-world validation.

## 3. Authorized Use & Access Control
- Users must access the platform only with authorized credentials and within their assigned role (`ADMIN`, `ANALYST`, or `VIEWER`).
- Automated scraping, credential sharing, or uploading executable/malicious payloads is prohibited.

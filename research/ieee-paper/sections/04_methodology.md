# IV. Proposed Methodology

## A. Preprocessing and Leakage Control
Raw tabular records undergo deterministic schema normalization (`schema_mapping.py`) and explicit removal of `LEAKAGE_COLUMNS` (`preprocessing.py`). Cyclical temporal features ($\sin(2\pi h/24)$, $\cos(2\pi h/24)$), night/weekend indicators, and multi-vehicle flags are derived prior to a stratified 70%/15%/15% train/validation/test split (`StratifiedGroupKFold` when duplicate feature vectors exist). A `ColumnTransformer` (`SimpleImputer`, `StandardScaler`, `OneHotEncoder`) is fit exclusively on the training partition.

## B. HAKA Architecture
The proposed **HAKA** (`HAKAModel` in `backend/app/ml/haka.py`) processes preprocessed features $x \in \mathbb{R}^D$ through three coupled stages:
1. **Autoencoder Bottleneck:** An encoder maps $x \to z \in \mathbb{R}^{16}$, while a decoder reconstructs $\hat{x}$ to regularize the latent manifold via MSE reconstruction loss.
2. **Latent Feature Attention:** `LatentFeatureAttention` computes scaled dot-product attention $A = \text{softmax}(QK^\top / \sqrt{8})$ over latent tokens, projects $AV$, and applies a sigmoid gating vector.
3. **B-Spline KAN Classifier:** Two `KANLinear` layers using Cox-de Boor B-splines (`grid_size=5`) with `LayerNorm` output 3-class severity logits. Training optimizes joint Cross-Entropy and reconstruction loss.

## C. Baselines and Vision Models
Tabular peers comprise `StandaloneKAN`, balanced `LogisticRegression`, and `HistGradientBoostingClassifier` (Random Forest is excluded from the required suite). Vision models comprise `AccidentSceneCNN` (ResNet18, `layer4[-1]`), `RoadHazardCNN` (4-layer Conv2d+BN+GAP, `conv4`), `vehicle_damage_resnet18` (3-class ResNet18), and COCO-pretrained `FasterRCNN-ResNet50-FPN-V2` (threshold $0.55$, IoU deduplication $0.45$).

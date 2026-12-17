# Benchmark Tables (Verified Evidence)

## Table I — Addis Ababa RTA Tabular Benchmark (Real Dataset, $N_{\text{test}} = 1,848$)
| Model | Accuracy | Macro-F1 | Weighted-F1 | Macro-Precision | Macro-Recall |
|---|---:|---:|---:|---:|---:|
| HistGradientBoosting (Balanced) | 0.6310 | **0.3849** | 0.6878 | 0.3900 | **0.5080** |
| Standalone KAN (B-Splines) | **0.8306** | 0.3616 | **0.7920** | **0.4058** | 0.3602 |
| Proposed HAKA (AE + Attn + KAN) | 0.8247 | 0.3556 | 0.7823 | 0.3959 | 0.3594 |
| Logistic Regression (Balanced) | 0.4886 | 0.3172 | 0.5822 | 0.3695 | 0.4587 |

## Table II — Synthetic Tabular Benchmarks (Pipeline Verification Only)
| Model & Dataset | Provenance | Test N | Accuracy | Macro-F1 | Weighted-F1 |
|---|---|---:|---:|---:|---:|
| HAKA v2 (`indian_roads_dataset_utf8.csv`) | SYNTHETIC | 3,000 | 0.5417 | 0.2586 | 0.4093 |
| HAKA v3 (`Bengaluru_SYNTHETIC_01..08`) | SYNTHETIC | 600 | 0.5067 | 0.4243 | 0.4870 |
| Majority Baseline (`Bengaluru_SYNTHETIC_01..08`) | SYNTHETIC | 600 | 0.5000 | 0.2222 | 0.3333 |

## Table III — Computer Vision Models
| Model | Task | Split & N | Accuracy | Macro-F1 | Weighted-F1 |
|---|---|---|---:|---:|---:|
| Accident Scene ResNet18 | Accident vs Non_Accident | Test (N=25) | 0.8400 | 0.8377 | 0.8369 |
| Road Hazard CNN | Plain vs Pothole | Test (N=17) | 0.8824 | 0.8786 | 0.8798 |
| Vehicle Damage ResNet18 | Minor / Moderate / Severe | Val (N=248) | 0.6734 | 0.6736 | 0.6764 |

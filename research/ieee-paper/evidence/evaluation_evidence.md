# Evaluation Evidence

1. **Addis Ababa RTA (`N_test = 1,848`, 70/15/15 stratified split, seed 42, `documentation/model_evaluation.md`):**
   - `HistGradientBoosting`: Acc `0.6310`, Macro-F1 `0.3849`, Weighted-F1 `0.6878`, Macro-P `0.3900`, Macro-R `0.5080`.
   - `Standalone KAN`: Acc `0.8306`, Macro-F1 `0.3616`, Weighted-F1 `0.7920`, Macro-P `0.4058`, Macro-R `0.3602`.
   - `Proposed HAKA`: Acc `0.8247`, Macro-F1 `0.3556`, Weighted-F1 `0.7823`, Macro-P `0.3959`, Macro-R `0.3594`.
   - `Logistic Regression`: Acc `0.4886`, Macro-F1 `0.3172`, Weighted-F1 `0.5822`, Macro-P `0.3695`, Macro-R `0.4587`.
2. **Synthetic Registry Models (`bundled_runtime/model_registry.json`):**
   - `HAKA v2` (Synthetic Indian, `N_test = 3,000`): Acc `0.5417`, Macro-F1 `0.2586`, Weighted-F1 `0.4093`.
   - `HAKA v3` (Synthetic Bengaluru 4k, `N_test = 600`): Acc `0.5067`, Bal-Acc `0.4340`, Macro-F1 `0.4243`, Brier `0.5926`, ECE `0.0281` (vs. Majority Baseline Acc `0.5000`, Macro-F1 `0.2222`).
3. **Computer Vision Models:**
   - `Accident Scene ResNet18` (`N_test = 25`): Acc `0.8400`, Bal-Acc `0.8462`, Macro-F1 `0.8377`, Weighted-F1 `0.8369`.
   - `Road Hazard CNN` (`N_test = 17`): Acc `0.8824`, Macro-F1 `0.8786`, Weighted-F1 `0.8798`, Confusion Matrix `[[9, 0], [2, 6]]`.
   - `Vehicle Damage ResNet18` (`N_val = 248` development validation, no separate test split): Val Acc `0.6734`, Bal-Acc `0.6758`, Macro-F1 `0.6736`.
4. **Missing Evidence Explicitly Noted:** No Addis Ababa `.pt`/`.joblib` checkpoints are stored in `bundled_runtime/`; Road Hazard CNN class-wise P/R/F1 are not stored in `model_registry.json` (only in `documentation/model_evaluation.md` for `N=17`).

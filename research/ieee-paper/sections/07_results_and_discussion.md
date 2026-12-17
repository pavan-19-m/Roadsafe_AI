# VII. Results and Discussion

## A. Real-World Addis Ababa RTA Benchmark ($N_{\text{test}} = 1,848$)
On the imbalanced Addis Ababa test set, **HistGradientBoostingClassifier** achieved the highest **Macro-F1 ($0.3849$)** and **Macro-Recall ($0.5080$)**, benefiting from balanced tree splits on `Serious` (recall $0.4198$) and `Fatal` (recall $0.4348$). **Standalone KAN** achieved the highest **Accuracy ($0.8306$)** and **Weighted-F1 ($0.7920$)** with Macro-F1 $0.3616$, while **Proposed HAKA** achieved **Accuracy $0.8247$**, **Weighted-F1 $0.7823$**, and **Macro-F1 $0.3556$**, outperforming balanced **Logistic Regression** (Accuracy $0.4886$, Macro-F1 $0.3172$). Because `Fatal` comprises only $1.28\%$ of records (23 test samples), neural models exhibit higher overall accuracy but lower minority-class recall than balanced gradient boosting.

## B. Synthetic Benchmark Sanity Checks
On the uniform synthetic Indian dataset ($N=3,000$), HAKA v2 achieved Accuracy $0.5417$ and Macro-F1 $0.2586$ (reflecting near-zero mutual information in synthetic features). On the 4,000-row Bengaluru synthetic split ($N=600$), HAKA v3 achieved Accuracy $0.5067$, Macro-F1 $0.4243$, Brier score $0.5926$, and ECE $0.0281$, outperforming the Majority Baseline (Accuracy $0.5000$, Macro-F1 $0.2222$). These synthetic results validate end-to-end training mechanics only and **do not** establish real-world Indian road generalization.

## C. Computer Vision Evaluation
- **Accident Scene ResNet18 ($N_{\text{test}}=25$):** Accuracy $0.8400$, Balanced Accuracy $0.8462$, Macro-F1 $0.8377$ (Accident F1 $0.8182$, Non_Accident F1 $0.8571$).
- **Road Hazard CNN ($N_{\text{test}}=17$):** Accuracy $0.8824$, Macro-F1 $0.8786$, Weighted-F1 $0.8798$, confusion matrix `[[9, 0], [2, 6]]`.
- **Vehicle Damage ResNet18 ($N_{\text{val}}=248$):** Development validation Accuracy $0.6734$, Macro-F1 $0.6736$ (Minor F1 $0.8095$, Moderate F1 $0.5529$, Severe F1 $0.6582$).

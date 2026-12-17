# IX. Limitations

1. **Extreme Minority-Class Sparsity:** With only $1.28\%$ `Fatal` samples in Addis Ababa RTA ($N_{\text{test}}=23$), Macro-F1 remains modest ($0.3172$–$0.3849$) across all four tabular families.
2. **Synthetic vs. Real Geographic Gap:** No real-world Indian road accident dataset is currently verified in the repository; synthetic Indian/Bengaluru datasets cannot support epidemiological claims about Indian roads.
3. **Small Vision Test Splits & Quarantined Sources:** Accident Scene ($N_{\text{test}}=25$) and Road Hazard ($N_{\text{test}}=17$) test sets are small; Road Hazard and Vehicle Damage archives lack documented external licenses and remain quarantined from new training.
4. **Checkpoint Availability:** Addis Ababa tabular metrics are documented from prior evaluation (`documentation/model_evaluation.md`), whereas the bundled portable runtime stores checkpoints trained on the synthetic datasets.
5. **Decision-Support Scope:** RoadSafe AI Next provides probabilistic risk estimates and visual localization cues for human analysts, not causal crash reconstruction.

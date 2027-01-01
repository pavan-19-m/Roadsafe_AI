# RoadSafe AI Next — Three-Folder Academic Asset Consolidation Report

- **Folders Compared:**
  1. `D:\RoadSafe-AI-upgrade-roadsafe-final` — contains **no** `research/` or `audit/` directory.
  2. `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final` — contains `research/ieee-paper/` (`RoadSafe_AI_Research_Paper.pdf`, `33.5 KB` `main.tex`, `5.2 KB` `references.bib`, `fig1`–`fig6`).
  3. `C:\Users\Erica Work\Desktop\RoadSafe-AI-Next` — contains the complete Phase 3 structured `research/ieee-paper/` workspace **plus** the 5 missing assets copied and SHA-256 verified from Folder 2.

---

## 1. Consolidated Academic Asset Inventory (`RoadSafe-AI-Next/research/ieee-paper/`)

| Asset | Location in `RoadSafe-AI-Next` | Size (Bytes) | Origin / Status |
| :--- | :--- | :---: | :--- |
| Compiled IEEE PDF | `research/ieee-paper/manuscript/RoadSafe_AI_Research_Paper.pdf` | `5,482,037` | Copied from C-Old (`SHA-256: 39ADF42D...`) |
| Phase 3 DOCX Manuscript | `research/ieee-paper/manuscript/main.docx` | `343,664` | Original `RoadSafe-AI-Next` Phase 3 deliverable |
| Phase 3 LaTeX Manuscript | `research/ieee-paper/manuscript/main.tex` | `17,700` | Original `RoadSafe-AI-Next` Phase 3 source (11 sections, 16 `\cite`) |
| Phase 3 Bibliography | `research/ieee-paper/references/references.bib` | `3,534` | Original `RoadSafe-AI-Next` bibliography |
| `fig1_system_architecture.png` | `research/ieee-paper/figures/fig1_system_architecture.png` | `114,984` | Original `RoadSafe-AI-Next` figure |
| `fig2_haka_architecture.png` | `research/ieee-paper/figures/fig2_haka_architecture.png` | `82,514` | Original `RoadSafe-AI-Next` figure |
| `fig3_addis_ababa_benchmark.png` | `research/ieee-paper/figures/fig3_addis_ababa_benchmark.png` | `62,629` | Original `RoadSafe-AI-Next` figure |
| `fig4_vision_benchmarks.png` | `research/ieee-paper/figures/fig4_vision_benchmarks.png` | `66,715` | Original `RoadSafe-AI-Next` figure |
| `fig3_tabular_benchmark_rta.png` | `research/ieee-paper/figures/fig3_tabular_benchmark_rta.png` | `118,887` | Copied from C-Old (`SHA-256: B37991FA...`) |
| `fig4_confusion_matrices.png` | `research/ieee-paper/figures/fig4_confusion_matrices.png` | `162,696` | Copied from C-Old (`SHA-256: 8C89B592...`) |
| `fig5_shap_global_haka_v3.png` | `research/ieee-paper/figures/fig5_shap_global_haka_v3.png` | `108,638` | Copied from C-Old (`SHA-256: B04C9C42...`) |
| `fig6_gradcam_vision_showcase.png` | `research/ieee-paper/figures/fig6_gradcam_vision_showcase.png` | `2,300,568` | Copied from C-Old (`SHA-256: BD600BEB...`) |
| Sections (`01_`–`10_`), `evidence/`, `tables/`, `appendices/` | `research/ieee-paper/` | 18 files | Original `RoadSafe-AI-Next` Phase 3 structured research workspace |

---

## 2. Manuscript Source Discrepancy & Dataset Provenance

- **Manuscript Discrepancy (Preserved Untouched):** `RoadSafe_AI_Research_Paper.pdf` (`5.48 MB`) was compiled from `C:\Users\Erica Work\Desktop\RoadSafe-AI-upgrade-roadsafe-final\research\ieee-paper\main.tex` (`33,510` B, 14 sections, 35 `\cite`, `fig1`–`fig6`), whereas `RoadSafe-AI-Next/research/ieee-paper/manuscript/main.tex` (`17,700` B, 11 sections, 16 `\cite`) is the Phase 3 manuscript. Both are preserved intact.
- **Dataset Provenance:** `data/rta_dataset_raw.csv` (`12,316` rows) is real Addis Ababa RTA data (Ethiopia). `indian_roads_dataset_utf8.csv` (`20,000` rows), `Bengaluru_SYNTHETIC_Training_01..08.csv` (`8 × 500` rows), and `Fixture 0..10` (`60` rows each) are flagged `is_synthetic = 1` in `data/roadsafe_v2.db`.

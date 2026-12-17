# RoadSafe AI Next — IEEE Research Paper Workspace

This folder (`research/ieee-paper/`) contains the repository-only IEEE conference research manuscript, verified experimental evidence, original figures, and BibTeX references for **RoadSafe AI Next**.

> **Note:** Per Phase 3 requirements, no website pages, routes, components, or backend APIs were added or modified for this research paper.

## Folder Structure
- `manuscript/`: `main.tex` (`IEEEtran` conference source), `main.docx` (generated & validated via `python-docx`), `abstract.md`, `keywords.md`. (`main.pdf` requires a local LaTeX compiler such as `pdflatex` or `tectonic`.)
- `sections/`: Modular Markdown drafts (`01_introduction.md` through `10_conclusion_and_future_work.md`).
- `figures/`: Original high-DPI PNG figures (`fig1_system_architecture.png` .. `fig4_vision_benchmarks.png`).
- `tables/`: `benchmark_tables.md`.
- `references/`: `references.bib` and `reference_verification.md`.
- `evidence/`: `model_inventory.md`, `dataset_provenance.md`, `evaluation_evidence.md`, `explainability_evidence.md`.
- `appendices/`, `templates/`, `PAPER_COMPLETION_REPORT.md`.

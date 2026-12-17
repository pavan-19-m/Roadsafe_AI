# IEEE Conference Template Notes

- **Document Class:** `\documentclass[conference]{IEEEtran}` (two-column IEEE conference format).
- **Packages Used:** `cite`, `amsmath,amssymb,amsfonts`, `graphicx`, `booktabs`, `url`, `hyperref`.
- **Compilation (when TeX Live / MiKTeX / Tectonic is installed):**
  ```bash
  cd research/ieee-paper/manuscript
  pdflatex main.tex
  bibtex main
  pdflatex main.tex
  pdflatex main.tex
  ```

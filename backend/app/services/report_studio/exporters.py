"""Multi-format exporters (PDF via ReportLab, DOCX via python-docx, Markdown, CSV)."""

import csv
import io
from typing import Any, Dict, List
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Image as RLImage, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ...db.models import Report
from ...storage.base import StorageBackend


def export_csv_bytes(report: Report, ir: Dict[str, Any]) -> bytes:
    output = io.StringIO()
    writer = csv.writer(output)
    models = (report.summary_data or {}).get("models", [])
    writer.writerow(["model", "version", "status", "training_job", "comparison_run", "accuracy", "macro_f1", "weighted_f1", "evaluation_rows"])
    for model in models:
        metrics = model.get("metrics", {})
        writer.writerow([
            model.get("name"),
            model.get("version"),
            model.get("status"),
            model.get("training_job_id"),
            metrics.get("comparison_id"),
            metrics.get("accuracy"),
            metrics.get("macro_f1"),
            metrics.get("weighted_f1"),
            metrics.get("test_samples"),
        ])
    # Also append any category-specific tables from IR
    for sec in ir.get("sections", []):
        for tbl in sec.get("tables", []):
            if tbl.get("title") == "Model Evaluation Summary":
                continue
            writer.writerow([])
            writer.writerow([f"# {sec.get('heading')} — {tbl.get('title', 'Table')}"])
            if tbl.get("headers"):
                writer.writerow(tbl["headers"])
            for row in tbl.get("rows", []):
                writer.writerow(row)
    return output.getvalue().encode("utf-8")


def export_pdf_bytes(ir: Dict[str, Any], storage: StorageBackend) -> bytes:
    buf = io.BytesIO()
    meta = ir["metadata"]

    def _draw_page_chrome(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#64748B"))
        canvas.drawString(0.65 * inch, 0.45 * inch, f"RoadSafe AI Next — {meta['category_name']} ({meta['report_id'][:8]})")
        canvas.drawRightString(A4[0] - 0.65 * inch, 0.45 * inch, f"Page {doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.75 * inch,
        title=meta["title"],
    )
    styles = getSampleStyleSheet()
    cover_title = ParagraphStyle("RSCoverTitle", parent=styles["Title"], fontSize=22, leading=28, textColor=colors.HexColor("#101820"), spaceAfter=14)
    cover_sub = ParagraphStyle("RSCoverSub", parent=styles["Normal"], fontSize=11, leading=16, textColor=colors.HexColor("#334155"), spaceAfter=8)
    h2_style = ParagraphStyle("RSH2", parent=styles["Heading2"], fontSize=13, leading=17, textColor=colors.HexColor("#101820"), spaceBefore=12, spaceAfter=6)
    body_style = ParagraphStyle("RSBody", parent=styles["Normal"], fontSize=9.5, leading=14, textColor=colors.HexColor("#1E293B"), spaceAfter=6)
    tbl_cell = ParagraphStyle("RSTableCell", parent=styles["Normal"], fontSize=7.8, leading=10, textColor=colors.HexColor("#0F172A"))

    story: List[Any] = []
    # Cover Page
    story.append(Spacer(1, 1.2 * inch))
    story.append(Paragraph("ROADSAFE AI NEXT", ParagraphStyle("RSBrand", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#E04F45"), spaceAfter=8)))
    story.append(Paragraph(meta["title"], cover_title))
    story.append(Paragraph(f"<b>Category:</b> {meta['category_name']}", cover_sub))
    story.append(Paragraph(f"<b>Report ID:</b> {meta['report_id']}", cover_sub))
    story.append(Paragraph(f"<b>Generated At (UTC):</b> {meta['generated_at']}", cover_sub))
    story.append(Paragraph(f"<b>Dataset Provenance:</b> {meta['provenance_summary']}", cover_sub))
    story.append(Spacer(1, 0.3 * inch))
    counts = meta.get("source_counts", {})
    if counts:
        summary_tbl = Table(
            [["Datasets", "Active Models", "Total Models", "Predictions", "Vision Analyses", "Jobs"],
             [str(counts.get("datasets", 0)), str(counts.get("active_models", 0)), str(counts.get("total_models", 0)),
              str(counts.get("predictions", 0)), str(counts.get("image_analyses", 0)), str(counts.get("training_jobs", 0))]],
            colWidths=[1.05 * inch] * 6,
        )
        summary_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#101820")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(summary_tbl)
    story.append(PageBreak())

    # Body Sections
    for sec in ir.get("sections", []):
        story.append(Paragraph(sec["heading"], h2_style))
        for p in sec.get("paragraphs", []):
            story.append(Paragraph(str(p).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"), body_style))
        for tbl in sec.get("tables", []):
            headers = tbl.get("headers", [])
            rows = tbl.get("rows", [])
            if not headers:
                continue
            data_rows = [[Paragraph(f"<b>{h}</b>", ParagraphStyle("RSHdr", parent=tbl_cell, textColor=colors.white)) for h in headers]]
            for r in rows[:35]:
                data_rows.append([Paragraph(str(c).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"), tbl_cell) for c in r])
            avail_w = A4[0] - 1.3 * inch
            col_w = avail_w / max(len(headers), 1)
            t = Table(data_rows, colWidths=[col_w] * len(headers), repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(Spacer(1, 4))
            story.append(t)
            story.append(Spacer(1, 8))
        for ck in sec.get("chart_keys", []):
            if storage.exists(ck):
                try:
                    img_bytes = storage.get_bytes(ck)
                    img = RLImage(io.BytesIO(img_bytes), width=5.8 * inch, height=2.9 * inch, kind="proportional")
                    story.append(Spacer(1, 4))
                    story.append(img)
                    story.append(Spacer(1, 8))
                except Exception:
                    pass

    doc.build(story, onFirstPage=_draw_page_chrome, onLaterPages=_draw_page_chrome)
    return buf.getvalue()


def export_docx_bytes(ir: Dict[str, Any], storage: StorageBackend) -> bytes:
    doc = Document()
    meta = ir["metadata"]

    # Cover Page
    brand = doc.add_paragraph()
    run_b = brand.add_run("ROADSAFE AI NEXT")
    run_b.bold = True
    run_b.font.size = Pt(11)
    run_b.font.color.rgb = RGBColor(0xE0, 0x4F, 0x45)

    title_p = doc.add_heading(meta["title"], level=0)
    title_p.runs[0].font.color.rgb = RGBColor(0x10, 0x18, 0x20)

    for label, val in [
        ("Category", meta["category_name"]),
        ("Report ID", meta["report_id"]),
        ("Generated At (UTC)", meta["generated_at"]),
        ("Dataset Provenance", meta["provenance_summary"]),
    ]:
        p = doc.add_paragraph()
        r1 = p.add_run(f"{label}: ")
        r1.bold = True
        p.add_run(str(val))

    doc.add_page_break()

    # Sections
    for sec in ir.get("sections", []):
        doc.add_heading(sec["heading"], level=1)
        for p in sec.get("paragraphs", []):
            doc.add_paragraph(str(p))
        for tbl in sec.get("tables", []):
            headers = tbl.get("headers", [])
            rows = tbl.get("rows", [])
            if not headers:
                continue
            table = doc.add_table(rows=1 + len(rows[:40]), cols=len(headers))
            table.style = "Table Grid"
            for idx, h in enumerate(headers):
                cell = table.rows[0].cells[idx]
                cell.text = str(h)
                if cell.paragraphs and cell.paragraphs[0].runs:
                    cell.paragraphs[0].runs[0].bold = True
            for r_idx, row in enumerate(rows[:40], start=1):
                for c_idx, val in enumerate(row):
                    table.rows[r_idx].cells[c_idx].text = str(val)
            doc.add_paragraph("")
        for ck in sec.get("chart_keys", []):
            if storage.exists(ck):
                try:
                    img_bytes = storage.get_bytes(ck)
                    doc.add_picture(io.BytesIO(img_bytes), width=Inches(5.8))
                except Exception:
                    pass

    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()

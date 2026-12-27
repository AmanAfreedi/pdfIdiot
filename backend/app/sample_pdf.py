from __future__ import annotations

import io
from pathlib import Path

import fitz
from PIL import Image, ImageDraw

from app.fonts import discover_fallback_fonts


def _make_sample_png() -> bytes:
    img = Image.new("RGBA", (320, 140), (37, 99, 235, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([12, 12, 308, 128], fill=(30, 41, 59, 255), outline=(255, 255, 255, 255), width=3)
    draw.ellipse([28, 34, 98, 104], fill=(59, 130, 246, 255))
    draw.rectangle([118, 46, 280, 66], fill=(248, 250, 252, 255))
    draw.rectangle([118, 80, 230, 94], fill=(148, 163, 184, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def generate_blank_pdf_bytes(width_pt: float = 612.0, height_pt: float = 792.0) -> bytes:
    doc = fitz.open()
    doc.new_page(width=width_pt, height=height_pt)
    data = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return data


def generate_sample_pdf_bytes() -> bytes:
    fallbacks = discover_fallback_fonts()
    sans_reg = fallbacks.get(("sans", False, False))
    sans_bold = fallbacks.get(("sans", True, False))
    serif_reg = fallbacks.get(("serif", False, False))

    doc = fitz.open()
    doc.set_metadata(
        {
            "title": "PDF Studio Sample Invoice",
            "author": "PDF Studio",
            "subject": "Interactive PDF Editing Demo",
            "keywords": "pdf, editor, fonts, invoice",
        }
    )

    # Page 1: Rich invoice/brochure page
    p1 = doc.new_page(width=612, height=792)

    def reg_font(page: fitz.Page, alias: str, info, fallback_b14: str) -> str:
        if info and Path(info.path).exists():
            page.insert_font(fontname=alias, fontfile=str(info.path))
            return alias
        return fallback_b14

    f_sans = reg_font(p1, "SampleSans", sans_reg, "helv")
    f_sans_b = reg_font(p1, "SampleSansB", sans_bold, "hebo")
    f_serif = reg_font(p1, "SampleSerif", serif_reg, "tiro")

    # Header bar
    shape = p1.new_shape()
    shape.draw_rect(fitz.Rect(48, 44, 564, 118))
    shape.finish(fill=(0.118, 0.161, 0.231), color=None)
    shape.commit()

    p1.insert_text((68, 82), "Northstar Design Studio", fontname=f_sans_b, fontsize=22, color=(1, 1, 1))
    p1.insert_text((68, 102), "Quarterly Project Brief  -  Editable PDF Sample", fontname=f_sans, fontsize=11, color=(0.8, 0.85, 0.92))

    # Serif section title + paragraph
    p1.insert_text((52, 162), "Executive Summary", fontname=f_serif, fontsize=18, color=(0.06, 0.09, 0.16))
    p1.insert_textbox(
        fitz.Rect(52, 178, 340, 270),
        "Click any text on this page to edit it live in the exact matching font. "
        "Try replacing this paragraph, dragging the badge image, or adding a signature below.",
        fontname=f_sans,
        fontsize=11,
        color=(0.2, 0.25, 0.33),
        lineheight=1.35,
    )

    # Embedded raster image
    png_bytes = _make_sample_png()
    p1.insert_image(fitz.Rect(365, 148, 560, 234), stream=png_bytes)

    # Mixed-style line (separate regular and bold-blue runs on the same baseline)
    p1.insert_text((52, 304), "Total Due: ", fontname=f_sans, fontsize=14, color=(0.12, 0.16, 0.23))
    p1.insert_text((132, 304), "$2,480.00", fontname=f_sans_b, fontsize=14, color=(0.145, 0.388, 0.922))

    # Divider line and border card
    card = p1.new_shape()
    card.draw_rect(fitz.Rect(52, 336, 560, 480))
    card.finish(fill=(0.973, 0.980, 0.988), color=(0.894, 0.898, 0.906), width=1.0)
    card.commit()

    p1.insert_text((72, 366), "Client Confirmation (Interactive Form Fields)", fontname=f_sans_b, fontsize=12, color=(0.12, 0.16, 0.23))

    # Form text field
    p1.insert_text((72, 404), "Approved By:", fontname=f_sans, fontsize=11, color=(0.28, 0.33, 0.41))
    txt_widget = fitz.Widget()
    txt_widget.field_name = "approved_by"
    txt_widget.field_type = fitz.PDF_WIDGET_TYPE_TEXT
    txt_widget.rect = fitz.Rect(160, 388, 390, 412)
    txt_widget.field_value = "Alex Rivera"
    txt_widget.text_fontsize = 11
    txt_widget.border_color = (0.79, 0.83, 0.88)
    txt_widget.fill_color = (1, 1, 1)
    p1.add_widget(txt_widget)

    # Form checkbox
    chk_widget = fitz.Widget()
    chk_widget.field_name = "terms_accepted"
    chk_widget.field_type = fitz.PDF_WIDGET_TYPE_CHECKBOX
    chk_widget.rect = fitz.Rect(72, 430, 88, 446)
    chk_widget.field_value = True
    p1.add_widget(chk_widget)
    p1.insert_text((98, 443), "I approve this revision for delivery", fontname=f_sans, fontsize=11, color=(0.28, 0.33, 0.41))

    # Clickable link
    link_rect = fitz.Rect(52, 514, 290, 536)
    p1.insert_text((52, 530), "Visit https://example.com/project-brief", fontname=f_sans, fontsize=11, color=(0.145, 0.388, 0.922))
    p1.insert_link({"kind": fitz.LINK_URI, "from": link_rect, "uri": "https://example.com/project-brief"})

    # Sticky note annotation
    note_annot = p1.add_text_annot((520, 360), "Review final invoice total before exporting.")
    note_annot.set_colors(stroke=(0.98, 0.80, 0.08))
    note_annot.update()

    # Footer
    p1.insert_text((52, 750), "Page 1 of 2  -  Generated locally by PDF Studio", fontname=f_sans, fontsize=9, color=(0.45, 0.5, 0.58))

    # Page 2: Landscape appendix page
    p2 = doc.new_page(width=792, height=612)
    f2_sans = reg_font(p2, "SampleSans", sans_reg, "helv")
    f2_bold = reg_font(p2, "SampleSansB", sans_bold, "hebo")
    p2.insert_text((56, 72), "Appendix — Landscape Schedule", fontname=f2_bold, fontsize=20, color=(0.06, 0.09, 0.16))
    p2.insert_text((56, 106), "Drag pages in the left sidebar to reorder, rotate, duplicate, or append another PDF.", fontname=f2_sans, fontsize=12, color=(0.28, 0.33, 0.41))

    s2 = p2.new_shape()
    s2.draw_rect(fitz.Rect(56, 140, 736, 360))
    s2.finish(fill=(0.945, 0.961, 0.976), color=(0.79, 0.83, 0.88), width=1.0)
    s2.commit()
    p2.insert_text((80, 180), "Milestone 1: Brand Discovery  -  Complete", fontname=f2_bold, fontsize=13, color=(0.12, 0.16, 0.23))
    p2.insert_text((80, 214), "Milestone 2: Interface Prototype  -  In Progress", fontname=f2_sans, fontsize=13, color=(0.145, 0.388, 0.922))
    p2.insert_text((80, 248), "Milestone 3: Production Launch  -  Scheduled", fontname=f2_sans, fontsize=13, color=(0.28, 0.33, 0.41))

    data = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return data

from pathlib import Path

import fitz

from app.parser import parse_document
from app.sample_pdf import generate_sample_pdf_bytes


def test_sample_pdf_has_rich_editable_elements(tmp_path: Path):
    data = generate_sample_pdf_bytes()
    doc = fitz.open(stream=data, filetype="pdf")
    pages, fonts, meta, warnings, flags = parse_document(doc, "sample1", tmp_path / "fonts")
    doc.close()

    assert len(pages) == 2
    assert meta.title == "PDF Studio Sample Invoice"
    assert len(fonts) >= 2
    assert len(pages[0].images) >= 1
    assert len(pages[0].links) >= 1
    assert pages[0].links[0].uri == "https://example.com/project-brief"
    assert any(f.field_type == "text" and f.field_name == "approved_by" for f in pages[0].form_fields)
    assert any(f.field_type == "checkbox" and f.field_name == "terms_accepted" for f in pages[0].form_fields)
    assert any(a.kind == "note" for a in pages[0].annotations)
    assert pages[1].width_pt > pages[1].height_pt  # landscape page 2
    assert flags["is_signed"] is False


def test_mixed_style_line_preserves_separate_runs(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 100), "Total: ", fontname="helv", fontsize=14, color=(0, 0, 0))
    page.insert_text((116, 100), "$420.00", fontname="hebo", fontsize=14, color=(0.145, 0.388, 0.922))
    raw = doc.tobytes()
    doc.close()

    reopened = fitz.open(stream=raw, filetype="pdf")
    pages, _fonts, _meta, _warnings, _flags = parse_document(reopened, "mix1", tmp_path / "fonts")
    reopened.close()

    runs = pages[0].text_runs
    assert len(runs) == 2
    assert "Total" in runs[0].text
    assert runs[0].color_hex == "#000000"
    assert runs[0].is_bold is False
    assert "$420.00" in runs[1].text
    assert runs[1].color_hex == "#2563EB"
    assert runs[1].is_bold is True


def test_same_style_paragraph_groups_into_multiline_run(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page()
    page.insert_textbox(
        fitz.Rect(72, 72, 260, 200),
        "First line of a paragraph that wraps cleanly across multiple lines inside one block.",
        fontname="helv",
        fontsize=11,
        lineheight=1.3,
    )
    raw = doc.tobytes()
    doc.close()

    reopened = fitz.open(stream=raw, filetype="pdf")
    pages, _fonts, _meta, _warnings, _flags = parse_document(reopened, "para1", tmp_path / "fonts")
    reopened.close()

    assert len(pages[0].text_runs) == 1
    assert pages[0].text_runs[0].is_multiline is True
    assert "\n" in pages[0].text_runs[0].text


def test_scanned_like_page_sets_flag_and_warning(tmp_path: Path):
    import io
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (600, 800), (240, 240, 240)).save(buf, format="PNG")

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_image(fitz.Rect(0, 0, 612, 792), stream=buf.getvalue())
    raw = doc.tobytes()
    doc.close()

    reopened = fitz.open(stream=raw, filetype="pdf")
    pages, _fonts, _meta, warnings, _flags = parse_document(reopened, "scan1", tmp_path / "fonts")
    reopened.close()

    assert pages[0].is_scanned_like is True
    assert any(w.code == "scanned_page" for w in warnings)

import io
from pathlib import Path

import fitz
from PIL import Image

from app.exporter import build_edited_pdf, render_preview_png
from app.fonts import ExtractedFont, discover_fallback_fonts
from app.models import (
    AnnotationEdit,
    EditManifest,
    FontDescriptor,
    FormUpdate,
    FreehandItem,
    FreehandPath,
    ImageAddition,
    ImageEdit,
    LinkEdit,
    MetadataEdit,
    PageSpec,
    ShapeItem,
    TextAddition,
    TextEdit,
)
from app.parser import parse_document
from app.sample_pdf import generate_sample_pdf_bytes
from app.sessions import SessionStore


def _png_bytes(color: tuple[int, int, int] = (220, 38, 38)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (60, 60), color).save(buf, format="PNG")
    return buf.getvalue()


def test_text_edit_replaces_text_and_preserves_image(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 100), "Original Title", fontname="helv", fontsize=18)
    page.insert_image(fitz.Rect(72, 200, 172, 300), stream=_png_bytes())
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "test.pdf")
    assert doc_id is not None

    src = fitz.open(stream=raw, filetype="pdf")
    pages, fonts, _meta, _w, _f = parse_document(src, doc_id, session.fonts_dir)
    src.close()
    session.extracted_fonts = fonts
    orig = pages[0].text_runs[0]

    manifest = EditManifest(
        pages=[
            PageSpec(
                page_uid=pages[0].page_uid,
                source_doc_id=doc_id,
                source_page_index=0,
                width_pt=612,
                height_pt=792,
            )
        ],
        text_edits=[
            TextEdit(
                id=orig.id,
                page_uid=pages[0].page_uid,
                original_bbox=orig.bbox,
                target_bbox=orig.bbox,
                original_text=orig.text,
                new_text="Updated Title",
                font_id=orig.font_id,
                font_size_pt=orig.font_size_pt,
                color_hex=orig.color_hex,
            )
        ],
    )

    out_bytes, _warnings = build_edited_pdf(session, manifest)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    text = out_doc[0].get_text().replace("\xa0", " ")
    assert "Updated Title" in text
    assert "Original Title" not in text
    assert len(out_doc[0].get_images()) == 1  # image preserved!
    out_doc.close()


def test_subset_font_fallback_warning_on_export(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 100), "Invoice", fontname="helv", fontsize=14)
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "subset.pdf")
    assert doc_id is not None

    src = fitz.open(stream=raw, filetype="pdf")
    pages, _fonts, _m, _w, _f = parse_document(src, doc_id, session.fonts_dir)
    src.close()

    fake_ttf = discover_fallback_fonts()[("sans", False, False)].path
    fid = "subset_fid"
    session.extracted_fonts = {
        fid: ExtractedFont(
            descriptor=FontDescriptor(
                font_id=fid,
                pdf_name="ABCDEF+TinySubset",
                base_family="TinySubset",
                classification="sans",
                is_subset=True,
                extractable=True,
                pymupdf_usable=True,
                format="ttf",
                fallback_family="Arial",
            ),
            binary_path=fake_ttf,
            unicodes={ord(c) for c in "Invoice "},
            pymupdf_usable=True,
        )
    }

    orig = pages[0].text_runs[0]
    manifest = EditManifest(
        pages=[PageSpec(page_uid=pages[0].page_uid, source_doc_id=doc_id, source_page_index=0)],
        text_edits=[
            TextEdit(
                id=orig.id,
                page_uid=pages[0].page_uid,
                original_bbox=orig.bbox,
                target_bbox=orig.bbox,
                original_text="Invoice",
                new_text="Invoice #987Z",
                font_id=fid,
                font_size_pt=14,
            )
        ],
    )
    out_bytes, warnings = build_edited_pdf(session, manifest)
    assert any(w.code == "font_fallback" for w in warnings)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    assert "Invoice #987Z" in out_doc[0].get_text().replace("\xa0", " ")
    out_doc.close()


def test_true_redact_vs_visual_coverup(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((80, 120), "SECRET_CODE_123", fontname="helv", fontsize=14)
    page.insert_image(fitz.Rect(80, 140, 180, 240), stream=_png_bytes())
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "redact.pdf")
    assert doc_id is not None
    puid = f"{doc_id}_p0"

    # Visual cover-up preserves underlying image
    vis_manifest = EditManifest(
        pages=[PageSpec(page_uid=puid, source_doc_id=doc_id, source_page_index=0)],
        shapes=[
            ShapeItem(
                id="w1",
                page_uid=puid,
                kind="whiteout",
                true_redact=False,
                bbox=(70, 90, 250, 260),
                fill_hex="#FFFFFF",
            )
        ],
    )
    vis_bytes, _ = build_edited_pdf(session, vis_manifest)
    vis_doc = fitz.open(stream=vis_bytes, filetype="pdf")
    assert "SECRET_CODE_123" in vis_doc[0].get_text()
    assert len(vis_doc[0].get_images()) == 1
    vis_doc.close()

    # True redact permanently removes both text and raster image
    red_manifest = EditManifest(
        pages=[PageSpec(page_uid=puid, source_doc_id=doc_id, source_page_index=0)],
        shapes=[
            ShapeItem(
                id="w2",
                page_uid=puid,
                kind="whiteout",
                true_redact=True,
                bbox=(70, 90, 250, 260),
                fill_hex="#000000",
            )
        ],
    )
    red_bytes, _ = build_edited_pdf(session, red_manifest)
    red_doc = fitz.open(stream=red_bytes, filetype="pdf")
    assert "SECRET_CODE_123" not in red_doc[0].get_text()
    assert len(red_doc[0].get_images()) == 0
    red_doc.close()


def test_multiline_auto_expand_keeps_all_words(tmp_path: Path):
    doc = fitz.open()
    doc.new_page(width=612, height=792)
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "wrap.pdf")
    assert doc_id is not None
    puid = f"{doc_id}_p0"

    long_text = "Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda FINAL_TOKEN_XYZ"
    manifest = EditManifest(
        pages=[PageSpec(page_uid=puid, source_doc_id=doc_id, source_page_index=0)],
        text_additions=[
            TextAddition(
                id="t1",
                page_uid=puid,
                target_bbox=(72, 72, 180, 92),  # intentionally short box
                new_text=long_text,
                is_multiline=True,
                font_size_pt=12,
            )
        ],
    )
    out_bytes, _ = build_edited_pdf(session, manifest)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    assert "FINAL_TOKEN_XYZ" in out_doc[0].get_text()
    out_doc.close()


def test_reorder_rotate_metadata_shapes_forms_and_preview(tmp_path: Path):
    sample = generate_sample_pdf_bytes()
    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(sample, "sample.pdf")
    assert doc_id is not None

    src = fitz.open(stream=sample, filetype="pdf")
    pages, fonts, _m, _w, _f = parse_document(src, doc_id, session.fonts_dir)
    src.close()
    session.extracted_fonts = fonts

    asset = store.add_asset(session.session_id, _png_bytes((22, 163, 74)), "image/png", 60, 60)
    txt_field = next(f for f in pages[0].form_fields if f.field_name == "approved_by")
    chk_field = next(f for f in pages[0].form_fields if f.field_name == "terms_accepted")

    # Swap page order and rotate original page 2 by 90°
    manifest = EditManifest(
        pages=[
            PageSpec(page_uid=pages[1].page_uid, source_doc_id=doc_id, source_page_index=1, rotation_delta=90, width_pt=pages[1].width_pt, height_pt=pages[1].height_pt),
            PageSpec(page_uid=pages[0].page_uid, source_doc_id=doc_id, source_page_index=0, width_pt=pages[0].width_pt, height_pt=pages[0].height_pt),
        ],
        image_additions=[
            ImageAddition(id="ia1", page_uid=pages[0].page_uid, asset_id=asset.asset_id, target_bbox=(400, 500, 480, 580))
        ],
        shapes=[
            ShapeItem(id="s1", page_uid=pages[0].page_uid, kind="arrow", points=[(100, 600), (220, 600)], stroke_hex="#2563EB", stroke_width_pt=2)
        ],
        freehand=[
            FreehandItem(id="fh1", page_uid=pages[0].page_uid, paths=[FreehandPath(points=[(100, 640), (140, 660), (180, 635)])], stroke_hex="#0F172A")
        ],
        annotations=[
            AnnotationEdit(id="a1", page_uid=pages[0].page_uid, kind="highlight", rect=(52, 148, 220, 166), content="Important", color_hex="#FDE047")
        ],
        links=[
            LinkEdit(id="l1", page_uid=pages[0].page_uid, rect=(52, 560, 180, 580), uri="https://pdfstudio.local")
        ],
        form_updates=[
            FormUpdate(id="f1", page_uid=pages[0].page_uid, xref=txt_field.xref, field_name="approved_by", field_type="text", value="Jordan Lee"),
            FormUpdate(id="f2", page_uid=pages[0].page_uid, xref=chk_field.xref, field_name="terms_accepted", field_type="checkbox", value=False),
        ],
        metadata=MetadataEdit(title="Final Contract", author="QA Team"),
    )

    out_bytes, _ = build_edited_pdf(session, manifest)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    assert len(out_doc) == 2
    assert out_doc.metadata["title"] == "Final Contract"
    assert out_doc[0].rotation == 90
    assert out_doc[0].rect.width == 612  # rotated landscape -> portrait
    assert any(l.get("uri") == "https://pdfstudio.local" for l in out_doc[1].get_links())
    out_widgets = {w.field_name: w.field_value for w in out_doc[1].widgets()}
    assert out_widgets["approved_by"] == "Jordan Lee"
    out_doc.close()

    png_bytes, _ = render_preview_png(session, 1, manifest, dpi=72)
    assert png_bytes.startswith(b"\x89PNG")


def test_forward_goto_link_does_not_crash_export(tmp_path: Path):
    doc = fitz.open()
    doc.new_page(width=612, height=792)
    doc.new_page(width=612, height=792)
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "links.pdf")
    assert doc_id is not None

    manifest = EditManifest(
        pages=[
            PageSpec(page_uid=f"{doc_id}_p0", source_doc_id=doc_id, source_page_index=0),
            PageSpec(page_uid=f"{doc_id}_p1", source_doc_id=doc_id, source_page_index=1),
        ],
        links=[
            LinkEdit(
                id="fwd1",
                page_uid=f"{doc_id}_p0",
                rect=(50, 50, 200, 80),
                target_page_index=1,
            ),
            LinkEdit(
                id="oob1",
                page_uid=f"{doc_id}_p0",
                rect=(50, 100, 200, 130),
                target_page_index=99,
            ),
        ],
    )
    out_bytes, _ = build_edited_pdf(session, manifest)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    goto_links = [l for l in out_doc[0].get_links() if l.get("kind") == fitz.LINK_GOTO]
    assert len(goto_links) == 1
    assert goto_links[0]["page"] == 1
    out_doc.close()


def test_true_redact_removes_widget_note_and_works_on_rotated_page(tmp_path: Path):
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((80, 700), "ROTATED_SECRET", fontname="helv", fontsize=14)
    w = fitz.Widget()
    w.field_name = "secret_field"
    w.field_type = fitz.PDF_WIDGET_TYPE_TEXT
    w.rect = fitz.Rect(80, 650, 240, 675)
    w.field_value = "TOP_SECRET_VALUE"
    page.add_widget(w)
    annot = page.add_text_annot((80, 620), "SECRET_NOTE_TEXT")
    annot.update()
    page.set_rotation(90)
    raw = doc.tobytes()
    doc.close()

    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(raw, "rot_redact.pdf")
    assert doc_id is not None

    src = fitz.open(stream=raw, filetype="pdf")
    pages, _fonts, _m, _w, _f = parse_document(src, doc_id, session.fonts_dir)
    src.close()

    manifest = EditManifest(
        pages=[
            PageSpec(
                page_uid=pages[0].page_uid,
                source_doc_id=doc_id,
                source_page_index=0,
                width_pt=pages[0].width_pt,
                height_pt=pages[0].height_pt,
            )
        ],
        shapes=[
            ShapeItem(
                id="r1",
                page_uid=pages[0].page_uid,
                kind="whiteout",
                true_redact=True,
                bbox=(60, 600, 280, 740),
                fill_hex="#000000",
            )
        ],
    )
    out_bytes, _ = build_edited_pdf(session, manifest)
    out_doc = fitz.open(stream=out_bytes, filetype="pdf")
    out_text = out_doc[0].get_text()
    assert "ROTATED_SECRET" not in out_text
    assert "TOP_SECRET_VALUE" not in out_text
    assert list(out_doc[0].widgets() or []) == []
    assert list(out_doc[0].annots() or []) == []
    out_doc.close()


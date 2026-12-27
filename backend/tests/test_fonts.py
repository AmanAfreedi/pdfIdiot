from pathlib import Path

import fitz

from app.fonts import (
    ExtractedFont,
    classify_font,
    discover_fallback_fonts,
    extract_document_fonts,
    resolve_font_for_text,
    strip_subset_prefix,
)
from app.models import FontDescriptor


def test_strip_subset_prefix():
    assert strip_subset_prefix("ABCDEF+Roboto-Regular") == ("Roboto-Regular", True)
    assert strip_subset_prefix("Helvetica") == ("Helvetica", False)
    assert strip_subset_prefix("XYZ+OpenSans") == ("XYZ+OpenSans", False)


def test_classify_font():
    assert classify_font("TimesNewRoman-BoldItalic") == ("serif", True, True)
    assert classify_font("CourierNew-Bold") == ("mono", True, False)
    assert classify_font("Helvetica-Oblique") == ("sans", False, True)
    assert classify_font("CustomName", pdf_flags=4 | 16) == ("serif", True, False)


def test_extract_document_fonts_with_embedded_ttf(tmp_path: Path):
    fallbacks = discover_fallback_fonts()
    sample_ttf = fallbacks[("sans", False, False)].path

    doc = fitz.open()
    page = doc.new_page()
    page.insert_font(fontname="EmbeddedSans", fontfile=str(sample_ttf))
    page.insert_text((72, 72), "Invoice", fontname="EmbeddedSans", fontsize=14)
    pdf_bytes = doc.tobytes()
    doc.close()

    reopened = fitz.open(stream=pdf_bytes, filetype="pdf")
    extracted = extract_document_fonts(reopened, tmp_path / "fonts", "doc1", fallbacks)
    reopened.close()

    assert len(extracted) >= 1
    ef = next(iter(extracted.values()))
    assert ef.descriptor.extractable is True
    assert ef.binary_path is not None and ef.binary_path.exists()
    assert ef.unicodes is not None and ord("I") in ef.unicodes


def test_missing_glyph_triggers_whole_span_fallback(tmp_path: Path):
    fallbacks = discover_fallback_fonts()
    subset_chars = {ord(c) for c in "Invoice "}
    fid = "doc1_7"
    fake_path = tmp_path / "fake.ttf"
    fake_path.write_bytes(b"fake")

    ef = ExtractedFont(
        descriptor=FontDescriptor(
            font_id=fid,
            pdf_name="ABCDEF+CustomSans-Regular",
            base_family="CustomSans-Regular",
            classification="sans",
            is_subset=True,
            is_bold=False,
            is_italic=False,
            extractable=True,
            pymupdf_usable=True,
            format="ttf",
            fallback_family="Arial",
        ),
        binary_path=fake_path,
        unicodes=subset_chars,
        pymupdf_usable=True,
    )

    path, status, family, missing, _b14 = resolve_font_for_text(
        text="Invoice #987Z",
        font_id=fid,
        requested_bold=False,
        requested_italic=False,
        requested_family=None,
        extracted_fonts={fid: ef},
        fallbacks=fallbacks,
    )
    assert status == "fallback"
    assert path is not None and path.exists()
    assert family == fallbacks[("sans", False, False)].family
    assert missing == ["#", "9", "8", "7", "Z"]


def test_bold_toggle_on_regular_only_font_swaps_to_bold_fallback(tmp_path: Path):
    fallbacks = discover_fallback_fonts()
    fid = "doc1_8"
    fake_path = tmp_path / "fake.ttf"
    fake_path.write_bytes(b"fake")
    ef = ExtractedFont(
        descriptor=FontDescriptor(
            font_id=fid,
            pdf_name="RegularOnly",
            base_family="RegularOnly",
            classification="sans",
            is_subset=False,
            is_bold=False,
            is_italic=False,
            extractable=True,
            pymupdf_usable=True,
            format="ttf",
            fallback_family="Arial",
        ),
        binary_path=fake_path,
        unicodes={ord(c) for c in "Hello"},
        pymupdf_usable=True,
    )

    path, status, _family, _missing, b14 = resolve_font_for_text(
        text="Hello",
        font_id=fid,
        requested_bold=True,
        requested_italic=False,
        requested_family=None,
        extracted_fonts={fid: ef},
        fallbacks=fallbacks,
    )
    assert status == "fallback"
    assert b14 == "hebo"
    assert path == fallbacks[("sans", True, False)].path

from __future__ import annotations

import io
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import fitz
from fontTools.ttLib import TTFont

from app.models import FontDescriptor

SUBSET_PREFIX_RE = re.compile(r"^[A-Z]{6}\+(.+)$")

Classification = Literal["sans", "serif", "mono"]

WINDOWS_FONTS_DIR = Path(r"C:\Windows\Fonts")

FALLBACK_CANDIDATES: dict[tuple[Classification, bool, bool], list[tuple[str, str]]] = {
    ("sans", False, False): [("Arial", "arial.ttf"), ("Segoe UI", "segoeui.ttf"), ("Calibri", "calibri.ttf")],
    ("sans", True, False): [("Arial", "arialbd.ttf"), ("Segoe UI", "segoeuib.ttf"), ("Calibri", "calibrib.ttf")],
    ("sans", False, True): [("Arial", "ariali.ttf"), ("Segoe UI", "segoeuii.ttf"), ("Calibri", "calibrii.ttf")],
    ("sans", True, True): [("Arial", "arialbi.ttf"), ("Segoe UI", "segoeuiz.ttf"), ("Calibri", "calibriz.ttf")],
    ("serif", False, False): [("Times New Roman", "times.ttf"), ("Georgia", "georgia.ttf")],
    ("serif", True, False): [("Times New Roman", "timesbd.ttf"), ("Georgia", "georgiab.ttf")],
    ("serif", False, True): [("Times New Roman", "timesi.ttf"), ("Georgia", "georgiai.ttf")],
    ("serif", True, True): [("Times New Roman", "timesbi.ttf"), ("Georgia", "georgiaz.ttf")],
    ("mono", False, False): [("Courier New", "cour.ttf"), ("Consolas", "consola.ttf")],
    ("mono", True, False): [("Courier New", "courbd.ttf"), ("Consolas", "consolab.ttf")],
    ("mono", False, True): [("Courier New", "couri.ttf"), ("Consolas", "consolai.ttf")],
    ("mono", True, True): [("Courier New", "courbi.ttf"), ("Consolas", "consolaz.ttf")],
}

EXTRA_CURATED_FAMILIES: dict[str, dict[tuple[bool, bool], list[str]]] = {
    "Arial": {
        (False, False): ["arial.ttf"],
        (True, False): ["arialbd.ttf"],
        (False, True): ["ariali.ttf"],
        (True, True): ["arialbi.ttf"],
    },
    "Calibri": {
        (False, False): ["calibri.ttf"],
        (True, False): ["calibrib.ttf"],
        (False, True): ["calibrii.ttf"],
        (True, True): ["calibriz.ttf"],
    },
    "Segoe UI": {
        (False, False): ["segoeui.ttf"],
        (True, False): ["segoeuib.ttf"],
        (False, True): ["segoeuii.ttf"],
        (True, True): ["segoeuiz.ttf"],
    },
    "Times New Roman": {
        (False, False): ["times.ttf"],
        (True, False): ["timesbd.ttf"],
        (False, True): ["timesi.ttf"],
        (True, True): ["timesbi.ttf"],
    },
    "Georgia": {
        (False, False): ["georgia.ttf"],
        (True, False): ["georgiab.ttf"],
        (False, True): ["georgiai.ttf"],
        (True, True): ["georgiaz.ttf"],
    },
    "Courier New": {
        (False, False): ["cour.ttf"],
        (True, False): ["courbd.ttf"],
        (False, True): ["couri.ttf"],
        (True, True): ["courbi.ttf"],
    },
    "Consolas": {
        (False, False): ["consola.ttf"],
        (True, False): ["consolab.ttf"],
        (False, True): ["consolai.ttf"],
        (True, True): ["consolaz.ttf"],
    },
}

BASE14_MAP: dict[tuple[Classification, bool, bool], str] = {
    ("sans", False, False): "helv",
    ("sans", True, False): "hebo",
    ("sans", False, True): "heit",
    ("sans", True, True): "hebi",
    ("serif", False, False): "tiro",
    ("serif", True, False): "tibo",
    ("serif", False, True): "tiit",
    ("serif", True, True): "tibi",
    ("mono", False, False): "cour",
    ("mono", True, False): "cobo",
    ("mono", False, True): "coit",
    ("mono", True, True): "cobi",
}


@dataclass
class FallbackFontInfo:
    family: str
    path: Path
    is_bold: bool
    is_italic: bool
    classification: Classification


@dataclass
class ExtractedFont:
    descriptor: FontDescriptor
    binary_path: Path | None
    unicodes: set[int] | None
    pymupdf_usable: bool


def strip_subset_prefix(name: str) -> tuple[str, bool]:
    if not name:
        return "Helvetica", False
    match = SUBSET_PREFIX_RE.match(name)
    if match:
        return match.group(1), True
    return name, False


def classify_font(base_family: str, pdf_flags: int = 0) -> tuple[Classification, bool, bool]:
    lower = base_family.lower()

    is_mono = bool(pdf_flags & 8) or any(
        k in lower for k in ("courier", "consola", "mono", "menlo", "fira code", "source code", "jetbrains", "dejavu sans mono")
    )
    is_serif = (not is_mono) and (
        bool(pdf_flags & 4)
        or any(
            k in lower
            for k in (
                "times",
                "serif",
                "georgia",
                "garamond",
                "baskerville",
                "palatino",
                "cambria",
                "merriweather",
                "tiro",
                "tibo",
                "tiit",
                "tibi",
                "bookman",
                "century",
                "minion",
            )
        )
    )
    classification: Classification = "mono" if is_mono else ("serif" if is_serif else "sans")

    is_bold = bool(pdf_flags & 16) or any(
        k in lower for k in ("bold", "black", "heavy", "semibold", "demibold", "hebo", "hebi", "tibo", "tibi", "cobo", "cobi", "-bd", "demi")
    )
    is_italic = bool(pdf_flags & 2) or any(
        k in lower for k in ("italic", "oblique", "slant", "heit", "hebi", "tiit", "tibi", "coit", "cobi")
    )
    return classification, is_bold, is_italic


def discover_fallback_fonts(fonts_dir: Path | None = None) -> dict[tuple[Classification, bool, bool], FallbackFontInfo]:
    search_dir = fonts_dir or WINDOWS_FONTS_DIR
    found: dict[tuple[Classification, bool, bool], FallbackFontInfo] = {}
    if not search_dir.exists():
        return found

    for key, candidates in FALLBACK_CANDIDATES.items():
        cls, is_bold, is_italic = key
        for family, filename in candidates:
            candidate_path = search_dir / filename
            if candidate_path.exists():
                found[key] = FallbackFontInfo(
                    family=family,
                    path=candidate_path,
                    is_bold=is_bold,
                    is_italic=is_italic,
                    classification=cls,
                )
                break
    return found


def find_curated_family_font(
    family: str,
    is_bold: bool,
    is_italic: bool,
    fonts_dir: Path | None = None,
) -> Path | None:
    search_dir = fonts_dir or WINDOWS_FONTS_DIR
    variants = EXTRA_CURATED_FAMILIES.get(family)
    if not variants or not search_dir.exists():
        return None
    for variant_key in ((is_bold, is_italic), (is_bold, False), (False, is_italic), (False, False)):
        for fname in variants.get(variant_key, []):
            p = search_dir / fname
            if p.exists():
                return p
    return None


def _compress_unicode_ranges(unicodes: set[int]) -> list[list[int]]:
    if not unicodes:
        return []
    sorted_cps = sorted(cp for cp in unicodes if 0 < cp <= 0x10FFFF)
    if not sorted_cps:
        return []
    ranges: list[list[int]] = []
    start = prev = sorted_cps[0]
    for cp in sorted_cps[1:]:
        if cp == prev + 1:
            prev = cp
        else:
            ranges.append([start, prev])
            start = prev = cp
    ranges.append([start, prev])
    return ranges


def _extract_unicodes(font_bytes: bytes) -> set[int] | None:
    try:
        tt = TTFont(io.BytesIO(font_bytes))
        cmap = tt.getBestCmap()
        tt.close()
        if not cmap:
            return None
        return set(cmap.keys())
    except Exception:
        return None


def _normalize_ext(ext: str) -> str | None:
    e = (ext or "").lower().lstrip(".")
    if e in ("ttf", "otf", "woff", "woff2"):
        return e
    if e in ("cff", "pfb", "pfa", "type1", "t1"):
        return e
    return None


def extract_document_fonts(
    doc: fitz.Document,
    fonts_dir: Path,
    source_doc_id: str,
    fallbacks: dict[tuple[Classification, bool, bool], FallbackFontInfo] | None = None,
) -> dict[str, ExtractedFont]:
    fonts_dir.mkdir(parents=True, exist_ok=True)
    fb_map = fallbacks if fallbacks is not None else discover_fallback_fonts()
    extracted: dict[str, ExtractedFont] = {}
    seen_xrefs: set[int] = set()

    for page in doc:
        for font_tuple in page.get_fonts(full=True):
            xref = font_tuple[0]
            if xref <= 0 or xref in seen_xrefs:
                continue
            seen_xrefs.add(xref)
            basefont_raw = font_tuple[3] or font_tuple[4] or f"font_{xref}"
            base_family, is_subset_prefix = strip_subset_prefix(basefont_raw)
            classification, is_bold, is_italic = classify_font(base_family, 0)

            fb_info = fb_map.get((classification, is_bold, is_italic)) or fb_map.get((classification, False, False)) or fb_map.get(("sans", False, False))
            fallback_family = fb_info.family if fb_info else "Arial"

            font_id = f"{source_doc_id}_{xref}"
            binary_path: Path | None = None
            unicodes: set[int] | None = None
            ext_norm: str | None = None
            extractable = False
            pymupdf_usable = False

            try:
                _name, ext, _ftype, content = doc.extract_font(xref)
                ext_norm = _normalize_ext(ext)
                if content and ext_norm in ("ttf", "otf"):
                    unicodes = _extract_unicodes(content)
                    out_path = fonts_dir / f"{font_id}.{ext_norm}"
                    out_path.write_bytes(content)
                    binary_path = out_path
                    extractable = True
                    # Quick sanity check that PyMuPDF can instantiate it
                    try:
                        test_font = fitz.Font(fontbuffer=content)
                        if test_font.glyph_count > 0:
                            pymupdf_usable = True
                    except Exception:
                        pymupdf_usable = False
                elif content and ext_norm is not None:
                    out_path = fonts_dir / f"{font_id}.{ext_norm}"
                    out_path.write_bytes(content)
                    binary_path = out_path
            except Exception:
                pass

            # Heuristic: embedded fonts with fewer than 180 code points are typically subsetted
            is_subset = is_subset_prefix or (unicodes is not None and len(unicodes) < 180)
            ranges = _compress_unicode_ranges(unicodes) if unicodes is not None else None

            descriptor = FontDescriptor(
                font_id=font_id,
                pdf_name=basefont_raw,
                base_family=base_family,
                classification=classification,
                is_subset=is_subset,
                is_bold=is_bold,
                is_italic=is_italic,
                extractable=extractable,
                pymupdf_usable=pymupdf_usable,
                format=ext_norm,
                fallback_family=fallback_family,
                supported_unicode_ranges=ranges,
            )
            extracted[font_id] = ExtractedFont(
                descriptor=descriptor,
                binary_path=binary_path,
                unicodes=unicodes,
                pymupdf_usable=pymupdf_usable,
            )

    return extracted


def _missing_chars_for_font(text: str, source: ExtractedFont) -> list[str]:
    missing: list[str] = []
    seen: set[str] = set()
    if source.unicodes is not None:
        for ch in text:
            if ch in ("\n", "\r", "\t"):
                continue
            if ord(ch) not in source.unicodes and ch not in seen:
                seen.add(ch)
                missing.append(ch)
        return missing

    # When Unicode cmap is absent (e.g. Identity-H / symbol subset), probe via fitz.Font.has_glyph
    if source.binary_path is not None and source.binary_path.exists():
        try:
            fobj = fitz.Font(fontbuffer=source.binary_path.read_bytes())
            for ch in text:
                if ch in ("\n", "\r", "\t"):
                    continue
                if not fobj.has_glyph(ord(ch)) and ch not in seen:
                    seen.add(ch)
                    missing.append(ch)
            return missing
        except Exception:
            # Cannot verify coverage -> force fallback rather than silently dropping glyphs
            return [ch for ch in text if ch not in ("\n", "\r", "\t")][:1] or ["?"]
    return [ch for ch in text if ch not in ("\n", "\r", "\t")][:1] or ["?"]


def _missing_chars_for_unicodes(text: str, unicodes: set[int] | None) -> list[str]:
    if unicodes is None:
        return []
    missing: list[str] = []
    seen: set[str] = set()
    for ch in text:
        if ch in ("\n", "\r", "\t"):
            continue
        if ord(ch) not in unicodes and ch not in seen:
            seen.add(ch)
            missing.append(ch)
    return missing


def resolve_font_for_text(
    text: str,
    font_id: str | None,
    requested_bold: bool,
    requested_italic: bool,
    requested_family: str | None,
    extracted_fonts: dict[str, ExtractedFont],
    fallbacks: dict[tuple[Classification, bool, bool], FallbackFontInfo],
    fonts_dir: Path | None = None,
) -> tuple[Path | None, str, str, list[str], str]:
    """
    Returns (font_path, status, resolved_family, missing_chars, base14_name).
    status is one of 'exact', 'subset', 'fallback'.
    """
    # If user explicitly picked a curated fallback family (e.g. "Georgia", "Courier New")
    if requested_family and requested_family in EXTRA_CURATED_FAMILIES:
        curated_path = find_curated_family_font(requested_family, requested_bold, requested_italic, fonts_dir)
        cls, _, _ = classify_font(requested_family, 0)
        b14 = BASE14_MAP[(cls, requested_bold, requested_italic)]
        if curated_path is not None:
            return curated_path, "fallback", requested_family, [], b14
        return None, "fallback", requested_family, [], b14

    source = extracted_fonts.get(font_id) if font_id else None

    if source is not None:
        desc = source.descriptor
        # If user toggled bold/italic away from the source font's native style,
        # first check if another extracted font in the same PDF matches the base stem + style.
        if (requested_bold != desc.is_bold) or (requested_italic != desc.is_italic):
            stem = re.split(r"[-,_\s]", desc.base_family)[0].lower()
            for cand in extracted_fonts.values():
                cdesc = cand.descriptor
                if (
                    cdesc.is_bold == requested_bold
                    and cdesc.is_italic == requested_italic
                    and cdesc.base_family.lower().startswith(stem)
                    and cand.pymupdf_usable
                    and cand.binary_path is not None
                ):
                    missing = _missing_chars_for_font(text, cand)
                    if not missing:
                        status = "subset" if cdesc.is_subset else "exact"
                        return cand.binary_path, status, cdesc.base_family, [], BASE14_MAP[(cdesc.classification, requested_bold, requested_italic)]
            # No matching extracted variant -> fall back cleanly
            fb = fallbacks.get((desc.classification, requested_bold, requested_italic)) or fallbacks.get(("sans", requested_bold, requested_italic))
            b14 = BASE14_MAP[(desc.classification, requested_bold, requested_italic)]
            return (fb.path if fb else None), "fallback", (fb.family if fb else "Arial"), [], b14

        # Native variant matches requested bold/italic
        if source.pymupdf_usable and source.binary_path is not None and source.binary_path.exists():
            missing = _missing_chars_for_font(text, source)
            if not missing:
                status = "subset" if desc.is_subset else "exact"
                return source.binary_path, status, desc.base_family, [], BASE14_MAP[(desc.classification, requested_bold, requested_italic)]
            # Missing glyphs -> whole-span fallback to full TTF
            fb = fallbacks.get((desc.classification, requested_bold, requested_italic)) or fallbacks.get(("sans", requested_bold, requested_italic))
            b14 = BASE14_MAP[(desc.classification, requested_bold, requested_italic)]
            return (fb.path if fb else None), "fallback", (fb.family if fb else "Arial"), missing, b14

        # Not extractable/usable -> fallback matching classification + style
        fb = fallbacks.get((desc.classification, requested_bold, requested_italic)) or fallbacks.get(("sans", requested_bold, requested_italic))
        b14 = BASE14_MAP[(desc.classification, requested_bold, requested_italic)]
        return (fb.path if fb else None), "fallback", (fb.family if fb else "Arial"), [], b14

    # No source font_id provided (e.g. newly added text box)
    cls, _, _ = classify_font(requested_family or "Arial", 0)
    fb = fallbacks.get((cls, requested_bold, requested_italic)) or fallbacks.get(("sans", requested_bold, requested_italic))
    b14 = BASE14_MAP[(cls, requested_bold, requested_italic)]
    return (fb.path if fb else None), "fallback", (fb.family if fb else "Arial"), [], b14

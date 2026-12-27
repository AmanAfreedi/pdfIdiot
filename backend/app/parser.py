from __future__ import annotations

from pathlib import Path
from typing import Literal

import fitz

from app.fonts import ExtractedFont, classify_font, discover_fallback_fonts, extract_document_fonts, strip_subset_prefix
from app.models import (
    AnnotationItem,
    DocumentMetadata,
    FormField,
    ImageBlock,
    LinkItem,
    PageDescriptor,
    TextRun,
    WarningItem,
)


def _int_color_to_hex(color_int: int) -> str:
    r = (color_int >> 16) & 0xFF
    g = (color_int >> 8) & 0xFF
    b = color_int & 0xFF
    return f"#{r:02X}{g:02X}{b:02X}"


def _rgb_tuple_to_hex(rgb: list[float] | tuple[float, ...] | None, default: str = "#FDE047") -> str:
    if not rgb:
        return default
    if len(rgb) == 1:
        v = max(0, min(255, int(round(rgb[0] * 255))))
        return f"#{v:02X}{v:02X}{v:02X}"
    if len(rgb) >= 3:
        r = max(0, min(255, int(round(rgb[0] * 255))))
        g = max(0, min(255, int(round(rgb[1] * 255))))
        b = max(0, min(255, int(round(rgb[2] * 255))))
        return f"#{r:02X}{g:02X}{b:02X}"
    return default


def _match_font_id(
    span_font_name: str,
    extracted_fonts: dict[str, ExtractedFont],
) -> str:
    clean_span, _ = strip_subset_prefix(span_font_name)
    for fid, ef in extracted_fonts.items():
        if ef.descriptor.pdf_name == span_font_name:
            return fid
    for fid, ef in extracted_fonts.items():
        if ef.descriptor.base_family.lower() == clean_span.lower():
            return fid
    return f"unresolved:{clean_span}"


def _group_line_spans(spans: list[dict], extracted_fonts: dict[str, ExtractedFont]) -> list[dict]:
    """
    Merge adjacent spans on the same line ONLY when font, rounded size, and color match
    and horizontal gap is small. Mixed-style runs stay separate so editing a bold/colored
    word never flattens neighboring styling.
    """
    grouped: list[dict] = []
    for sp in spans:
        text = sp.get("text", "")
        if not text:
            continue
        bbox = sp["bbox"]
        font_name = sp.get("font", "Helvetica")
        font_id = _match_font_id(font_name, extracted_fonts)
        size = float(sp.get("size", 12.0))
        color_hex = _int_color_to_hex(int(sp.get("color", 0)))
        flags = int(sp.get("flags", 0))
        origin = sp.get("origin", (bbox[0], bbox[3]))
        style_key = (font_id, round(size, 1), color_hex, flags & (2 | 16))

        if grouped:
            prev = grouped[-1]
            gap = bbox[0] - prev["bbox"][2]
            if (
                prev["style_key"] == style_key
                and abs(prev["origin"][1] - origin[1]) <= max(2.0, size * 0.25)
                and -size * 0.6 <= gap <= size * 0.75
            ):
                prev["text"] += text
                prev["bbox"] = (
                    min(prev["bbox"][0], bbox[0]),
                    min(prev["bbox"][1], bbox[1]),
                    max(prev["bbox"][2], bbox[2]),
                    max(prev["bbox"][3], bbox[3]),
                )
                continue

        # Trim pure-whitespace standalone spans
        if not text.strip():
            continue

        grouped.append(
            {
                "style_key": style_key,
                "font_id": font_id,
                "font_name": font_name,
                "size": size,
                "color_hex": color_hex,
                "flags": flags,
                "bbox": (float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])),
                "origin": (float(origin[0]), float(origin[1])),
                "text": text,
            }
        )
    return grouped


def _sample_run_bg_hex(page: fitz.Page, bbox: tuple[float, float, float, float]) -> str:
    pad = 2.0
    cb = page.cropbox
    unrot = fitz.Rect(
        max(cb.x0, bbox[0] - pad),
        max(cb.y0, bbox[1] - pad),
        min(cb.x1, bbox[2] + pad),
        min(cb.y1, bbox[3] + pad),
    )
    if unrot.is_empty or unrot.width < 2 or unrot.height < 2:
        return "#FFFFFF"
    clip_rect = (unrot * page.rotation_matrix) & page.rect
    if clip_rect.is_empty or clip_rect.width < 2 or clip_rect.height < 2:
        return "#FFFFFF"
    try:
        pix = page.get_pixmap(clip=clip_rect, dpi=48, alpha=False, annots=False)
        w, h, n = pix.width, pix.height, pix.n
        samples = pix.samples
        if w < 2 or h < 2 or n < 3:
            return "#FFFFFF"
        border_rgb: list[tuple[int, int, int]] = []
        for x in range(w):
            for y in (0, h - 1):
                idx = (y * w + x) * n
                border_rgb.append((samples[idx], samples[idx + 1], samples[idx + 2]))
        for y in range(1, h - 1):
            for x in (0, w - 1):
                idx = (y * w + x) * n
                border_rgb.append((samples[idx], samples[idx + 1], samples[idx + 2]))
        if not border_rgb:
            return "#FFFFFF"
        mid = len(border_rgb) // 2
        mr = sorted(c[0] for c in border_rgb)[mid]
        mg = sorted(c[1] for c in border_rgb)[mid]
        mb = sorted(c[2] for c in border_rgb)[mid]
        return f"#{mr:02X}{mg:02X}{mb:02X}"
    except Exception:
        return "#FFFFFF"


def _extract_text_runs(
    page: fitz.Page,
    page_uid: str,
    extracted_fonts: dict[str, ExtractedFont],
) -> list[TextRun]:
    data = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)
    runs: list[TextRun] = []
    run_idx = 0

    for block in data.get("blocks", []):
        if block.get("type", 0) != 0:
            continue
        lines = block.get("lines", [])
        if not lines:
            continue

        block_line_groups: list[list[dict]] = []
        for line in lines:
            merged = _group_line_spans(line.get("spans", []), extracted_fonts)
            if merged:
                block_line_groups.append(merged)

        if not block_line_groups:
            continue

        # Only collapse consecutive single-run lines with identical style into a multiline TextRun
        i = 0
        while i < len(block_line_groups):
            current_line = block_line_groups[i]
            if len(current_line) == 1:
                base = dict(current_line[0])
                line_texts = [base["text"].rstrip()]
                line_origins = [base["origin"][1]]
                bbox = base["bbox"]
                j = i + 1
                while j < len(block_line_groups):
                    nxt_line = block_line_groups[j]
                    if len(nxt_line) != 1:
                        break
                    nxt = nxt_line[0]
                    dy = nxt["origin"][1] - line_origins[-1]
                    if (
                        nxt["style_key"] == base["style_key"]
                        and abs(nxt["bbox"][0] - bbox[0]) <= max(8.0, base["size"] * 0.8)
                        and 0.6 * base["size"] <= dy <= 2.2 * base["size"]
                    ):
                        line_texts.append(nxt["text"].rstrip())
                        line_origins.append(nxt["origin"][1])
                        bbox = (
                            min(bbox[0], nxt["bbox"][0]),
                            min(bbox[1], nxt["bbox"][1]),
                            max(bbox[2], nxt["bbox"][2]),
                            max(bbox[3], nxt["bbox"][3]),
                        )
                        j += 1
                    else:
                        break

                is_multiline = len(line_texts) > 1
                if is_multiline:
                    avg_dy = (line_origins[-1] - line_origins[0]) / max(1, len(line_origins) - 1)
                    line_height = round(max(1.0, min(2.5, avg_dy / max(1.0, base["size"]))), 2)
                else:
                    line_height = 1.2

                clean_text = "\n".join(line_texts).strip() if is_multiline else base["text"].strip()
                if clean_text:
                    clean_fam, _ = strip_subset_prefix(base["font_name"])
                    _cls, is_bold, is_italic = classify_font(clean_fam, base["flags"])
                    if base["font_id"] in extracted_fonts:
                        desc = extracted_fonts[base["font_id"]].descriptor
                        if is_bold and not desc.is_bold:
                            desc.is_bold = True
                        if is_italic and not desc.is_italic:
                            desc.is_italic = True
                    run_bbox = tuple(round(v, 2) for v in bbox)
                    runs.append(
                        TextRun(
                            id=f"{page_uid}_t{run_idx}",
                            bbox=run_bbox,  # type: ignore[arg-type]
                            origin=(round(base["origin"][0], 2), round(base["origin"][1], 2)),
                            text=clean_text,
                            is_multiline=is_multiline,
                            font_id=base["font_id"],
                            font_name=base["font_name"],
                            font_size_pt=round(base["size"], 2),
                            color_hex=base["color_hex"],
                            bg_fill_hex=_sample_run_bg_hex(page, run_bbox),  # type: ignore[arg-type]
                            is_bold=is_bold,
                            is_italic=is_italic,
                            line_height=line_height,
                            letter_spacing=0.0,
                            align="left",
                        )
                    )
                    run_idx += 1
                i = j
            else:
                # Mixed-style line: emit each run separately to preserve inline styles
                for seg in current_line:
                    clean_text = seg["text"].strip()
                    if not clean_text:
                        continue
                    clean_fam, _ = strip_subset_prefix(seg["font_name"])
                    _cls, is_bold, is_italic = classify_font(clean_fam, seg["flags"])
                    if seg["font_id"] in extracted_fonts:
                        desc = extracted_fonts[seg["font_id"]].descriptor
                        if is_bold and not desc.is_bold:
                            desc.is_bold = True
                        if is_italic and not desc.is_italic:
                            desc.is_italic = True
                    seg_bbox = tuple(round(v, 2) for v in seg["bbox"])
                    runs.append(
                        TextRun(
                            id=f"{page_uid}_t{run_idx}",
                            bbox=seg_bbox,  # type: ignore[arg-type]
                            origin=(round(seg["origin"][0], 2), round(seg["origin"][1], 2)),
                            text=clean_text,
                            is_multiline=False,
                            font_id=seg["font_id"],
                            font_name=seg["font_name"],
                            font_size_pt=round(seg["size"], 2),
                            color_hex=seg["color_hex"],
                            bg_fill_hex=_sample_run_bg_hex(page, seg_bbox),  # type: ignore[arg-type]
                            is_bold=is_bold,
                            is_italic=is_italic,
                            line_height=1.2,
                            letter_spacing=0.0,
                            align="left",
                        )
                    )
                    run_idx += 1
                i += 1

    return runs


def _extract_images(page: fitz.Page, page_uid: str) -> list[ImageBlock]:
    images: list[ImageBlock] = []
    seen: set[tuple[int, tuple[int, int, int, int]]] = set()
    for idx, info in enumerate(page.get_image_info(xrefs=True)):
        xref = int(info.get("xref", 0))
        bbox = info.get("bbox")
        if not bbox or xref <= 0:
            continue
        x0, y0, x1, y1 = float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])
        if x1 - x0 < 2 or y1 - y0 < 2:
            continue
        key = (xref, (round(x0), round(y0), round(x1), round(y1)))
        if key in seen:
            continue
        seen.add(key)
        images.append(
            ImageBlock(
                id=f"{page_uid}_img{idx}",
                xref=xref,
                bbox=(round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)),
                width_px=int(info.get("width", 0)),
                height_px=int(info.get("height", 0)),
            )
        )
    return images


def _extract_links(page: fitz.Page, page_uid: str) -> list[LinkItem]:
    links: list[LinkItem] = []
    derot = page.derotation_matrix
    for idx, lnk in enumerate(page.get_links()):
        rect = lnk.get("from")
        if not rect:
            continue
        uri = lnk.get("uri")
        target_page = lnk.get("page")
        if uri is None and (target_page is None or target_page < 0):
            continue
        # Convert rotated visual link rect into canonical unrotated PDF coords
        unrot = (fitz.Rect(rect) * derot).normalize()
        links.append(
            LinkItem(
                id=f"{page_uid}_lnk{idx}",
                rect=(round(unrot.x0, 2), round(unrot.y0, 2), round(unrot.x1, 2), round(unrot.y1, 2)),
                uri=uri,
                target_page_index=int(target_page) if target_page is not None and target_page >= 0 else None,
            )
        )
    return links


def _extract_form_fields(page: fitz.Page, page_uid: str) -> tuple[list[FormField], bool]:
    fields: list[FormField] = []
    has_sig = False
    widgets = page.widgets()
    if not widgets:
        return fields, False

    for idx, w in enumerate(widgets):
        wtype = w.field_type
        if wtype == fitz.PDF_WIDGET_TYPE_SIGNATURE:
            has_sig = True
            continue
        ft: Literal["text", "checkbox", "radio", "dropdown", "listbox", "unknown"] = "unknown"
        val: str | bool | None = w.field_value
        options: list[str] = []
        export_value: str | None = None

        if wtype == fitz.PDF_WIDGET_TYPE_TEXT:
            ft = "text"
            val = str(w.field_value) if w.field_value is not None else ""
        elif wtype == fitz.PDF_WIDGET_TYPE_CHECKBOX:
            ft = "checkbox"
            val = bool(w.field_value and str(w.field_value).lower() not in ("off", "false", "0", ""))
        elif wtype == fitz.PDF_WIDGET_TYPE_RADIOBUTTON:
            ft = "radio"
            try:
                export_value = w.on_state()
            except Exception:
                export_value = None
            val = str(w.field_value) if w.field_value is not None else ""
        elif wtype == fitz.PDF_WIDGET_TYPE_COMBOBOX:
            ft = "dropdown"
            val = str(w.field_value) if w.field_value is not None else ""
            if w.choice_values:
                options = [str(o[0] if isinstance(o, (tuple, list)) else o) for o in w.choice_values]
        elif wtype == fitz.PDF_WIDGET_TYPE_LISTBOX:
            ft = "listbox"
            val = str(w.field_value) if w.field_value is not None else ""
            if w.choice_values:
                options = [str(o[0] if isinstance(o, (tuple, list)) else o) for o in w.choice_values]

        rect = w.rect
        fields.append(
            FormField(
                id=f"{page_uid}_fld{idx}",
                xref=int(w.xref),
                field_name=str(w.field_name or f"field_{idx}"),
                field_type=ft,
                rect=(round(rect.x0, 2), round(rect.y0, 2), round(rect.x1, 2), round(rect.y1, 2)),
                value=val,
                options=options,
                export_value=export_value,
            )
        )
    return fields, has_sig


def _extract_annotations(page: fitz.Page, page_uid: str) -> list[AnnotationItem]:
    items: list[AnnotationItem] = []
    annots = page.annots()
    if not annots:
        return items

    for idx, annot in enumerate(annots):
        atype = annot.type[0] if annot.type else -1
        if atype == fitz.PDF_ANNOT_TEXT:
            kind: Literal["note", "highlight", "freetext"] = "note"
        elif atype == fitz.PDF_ANNOT_HIGHLIGHT:
            kind = "highlight"
        elif atype == fitz.PDF_ANNOT_FREE_TEXT:
            kind = "freetext"
        else:
            continue

        rect = annot.rect
        colors = annot.colors or {}
        stroke = colors.get("stroke") or colors.get("fill")
        info = annot.info or {}
        items.append(
            AnnotationItem(
                id=f"{page_uid}_ann{idx}",
                xref=int(annot.xref),
                kind=kind,
                rect=(round(rect.x0, 2), round(rect.y0, 2), round(rect.x1, 2), round(rect.y1, 2)),
                content=str(info.get("content", "") or ""),
                color_hex=_rgb_tuple_to_hex(stroke, "#FDE047"),
            )
        )
    return items


def parse_document(
    doc: fitz.Document,
    source_doc_id: str,
    fonts_dir: Path,
    fallbacks: dict | None = None,
) -> tuple[list[PageDescriptor], dict[str, ExtractedFont], DocumentMetadata, list[WarningItem], dict[str, bool]]:
    fb_map = fallbacks if fallbacks is not None else discover_fallback_fonts()
    extracted_fonts = extract_document_fonts(doc, fonts_dir, source_doc_id, fb_map)
    warnings: list[WarningItem] = []
    pages: list[PageDescriptor] = []
    is_signed = False

    for page_idx, page in enumerate(doc):
        page_uid = f"{source_doc_id}_p{page_idx}"
        unrot_rect = page.cropbox
        text_runs = _extract_text_runs(page, page_uid, extracted_fonts)
        images = _extract_images(page, page_uid)
        links = _extract_links(page, page_uid)
        form_fields, page_has_sig = _extract_form_fields(page, page_uid)
        annotations = _extract_annotations(page, page_uid)
        if page_has_sig:
            is_signed = True

        # Detect scanned image-only page
        page_area = max(1.0, unrot_rect.width * unrot_rect.height)
        large_img = any(((img.bbox[2] - img.bbox[0]) * (img.bbox[3] - img.bbox[1])) >= 0.6 * page_area for img in images)
        is_scanned_like = large_img and len(text_runs) == 0
        if is_scanned_like:
            warnings.append(
                WarningItem(
                    code="scanned_page",
                    message=f"Page {page_idx + 1} appears to be a scanned image without selectable text (OCR is not included in V1).",
                    page_num=page_idx,
                )
            )

        pages.append(
            PageDescriptor(
                page_uid=page_uid,
                source_doc_id=source_doc_id,
                source_page_index=page_idx,
                width_pt=round(float(unrot_rect.width), 2),
                height_pt=round(float(unrot_rect.height), 2),
                rotation=int(page.rotation or 0),
                is_scanned_like=is_scanned_like,
                text_runs=text_runs,
                images=images,
                links=links,
                form_fields=form_fields,
                annotations=annotations,
            )
        )

    raw_meta = doc.metadata or {}
    metadata = DocumentMetadata(
        title=str(raw_meta.get("title") or ""),
        author=str(raw_meta.get("author") or ""),
        subject=str(raw_meta.get("subject") or ""),
        keywords=str(raw_meta.get("keywords") or ""),
    )

    is_restricted = False
    try:
        perms = doc.permissions
        # Standard PDF full permission bitmask checks modify/copy bits
        if doc.is_encrypted or (perms != -1 and not (perms & fitz.PDF_PERM_MODIFY)):
            is_restricted = True
    except Exception:
        pass

    if is_signed:
        warnings.append(
            WarningItem(
                code="signed_document",
                message="This PDF contains a digital signature. Exporting edits will invalidate the existing signature.",
            )
        )
    if is_restricted:
        warnings.append(
            WarningItem(
                code="restricted_document",
                message="This PDF has editing restrictions. Exporting creates an unrestricted copy.",
            )
        )

    return pages, extracted_fonts, metadata, warnings, {"is_signed": is_signed, "is_restricted": is_restricted}

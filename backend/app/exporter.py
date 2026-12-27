from __future__ import annotations

import math
from pathlib import Path

import fitz

from app.fonts import discover_fallback_fonts, resolve_font_for_text
from app.models import (
    AnnotationEdit,
    EditManifest,
    FormUpdate,
    FreehandItem,
    ImageAddition,
    ImageEdit,
    LinkEdit,
    PageSpec,
    ShapeItem,
    TextAddition,
    TextEdit,
    WarningItem,
)
from app.sessions import SessionData


def _hex_to_rgb(hex_color: str | None, default: tuple[float, float, float] = (0.0, 0.0, 0.0)) -> tuple[float, float, float]:
    if not hex_color:
        return default
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return default
    try:
        r = int(h[0:2], 16) / 255.0
        g = int(h[2:4], 16) / 255.0
        b = int(h[4:6], 16) / 255.0
        return (r, g, b)
    except ValueError:
        return default


def sample_background_color(
    page: fitz.Page,
    bbox: tuple[float, float, float, float],
) -> tuple[tuple[float, float, float], bool]:
    """
    Samples pixels along the outer border just outside `bbox` to infer the local
    background color. Returns (rgb_0_to_1, is_complex_bg).
    """
    pad = 2.0
    cb = page.cropbox
    unrot = fitz.Rect(
        max(cb.x0, bbox[0] - pad),
        max(cb.y0, bbox[1] - pad),
        min(cb.x1, bbox[2] + pad),
        min(cb.y1, bbox[3] + pad),
    )
    if unrot.is_empty or unrot.width < 2 or unrot.height < 2:
        return (1.0, 1.0, 1.0), False

    sample_rect = (unrot * page.rotation_matrix) & page.rect
    if sample_rect.is_empty or sample_rect.width < 2 or sample_rect.height < 2:
        return (1.0, 1.0, 1.0), False

    try:
        pix = page.get_pixmap(clip=sample_rect, dpi=72, alpha=False)
        w, h, n = pix.width, pix.height, pix.n
        samples = pix.samples
        if w < 2 or h < 2 or n < 3:
            return (1.0, 1.0, 1.0), False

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
            return (1.0, 1.0, 1.0), False

        rs = sorted(c[0] for c in border_rgb)
        gs = sorted(c[1] for c in border_rgb)
        bs = sorted(c[2] for c in border_rgb)
        mid = len(border_rgb) // 2
        mr, mg, mb = rs[mid], gs[mid], bs[mid]

        # Compute variance / spread to flag complex imagery/gradients behind text
        deviations = [abs(c[0] - mr) + abs(c[1] - mg) + abs(c[2] - mb) for c in border_rgb]
        avg_dev = sum(deviations) / len(deviations)
        is_complex = avg_dev > 35.0
        return (mr / 255.0, mg / 255.0, mb / 255.0), is_complex
    except Exception:
        return (1.0, 1.0, 1.0), False


def _measure_text(text: str, font_obj: fitz.Font, fontsize: float, letter_spacing: float = 0.0) -> float:
    base = font_obj.text_length(text, fontsize=fontsize)
    if letter_spacing and len(text) > 1:
        base += letter_spacing * (len(text) - 1)
    return base


def _wrap_lines(
    text: str,
    max_width: float,
    font_obj: fitz.Font,
    fontsize: float,
    letter_spacing: float = 0.0,
) -> list[str]:
    if max_width <= 8:
        return text.split("\n")
    out: list[str] = []
    for paragraph in text.split("\n"):
        if not paragraph:
            out.append("")
            continue
        words = paragraph.split(" ")
        current = ""
        for word in words:
            candidate = word if not current else f"{current} {word}"
            if _measure_text(candidate, font_obj, fontsize, letter_spacing) <= max_width or not current:
                current = candidate
            else:
                out.append(current)
                current = word
        if current:
            out.append(current)
    return out


def _draw_text_block(
    page: fitz.Page,
    *,
    text: str,
    bbox: tuple[float, float, float, float],
    is_multiline: bool,
    font_path: Path | None,
    base14_name: str,
    font_size_pt: float,
    color_rgb: tuple[float, float, float],
    opacity: float,
    is_underline: bool,
    align: str,
    line_height: float,
    letter_spacing: float,
) -> tuple[bool, tuple[float, float, float, float]]:
    """
    Draws selectable real PDF text using TextWriter. Single-line runs extend horizontally;
    multi-line runs wrap at bbox width and auto-expand downward so text is never clipped.
    Returns (crossed_page_margin, final_bbox).
    """
    if not text:
        return False, bbox

    if font_path is not None and font_path.exists():
        try:
            font_obj = fitz.Font(fontfile=str(font_path))
        except Exception:
            font_obj = fitz.Font(fontname=base14_name)
    else:
        font_obj = fitz.Font(fontname=base14_name)

    asc = font_obj.ascender if font_obj.ascender > 0 else 0.8
    x0, y0, x1, y1 = bbox
    box_width = max(12.0, x1 - x0)

    lines = (
        _wrap_lines(text, box_width, font_obj, font_size_pt, letter_spacing)
        if is_multiline
        else text.split("\n")
    )
    step_y = font_size_pt * max(0.95, line_height)
    baseline_y = y0 + font_size_pt * asc

    tw = fitz.TextWriter(page.cropbox, opacity=max(0.0, min(1.0, opacity)))
    shape = page.new_shape() if is_underline else None
    max_x_reached = x0
    final_y = baseline_y

    for i, line in enumerate(lines):
        ly = baseline_y + i * step_y
        final_y = ly
        if not line:
            continue
        lw = _measure_text(line, font_obj, font_size_pt, letter_spacing)
        if is_multiline:
            if align == "center":
                lx = x0 + max(0.0, (box_width - lw) / 2.0)
            elif align == "right":
                lx = x0 + max(0.0, box_width - lw)
            else:
                lx = x0
        else:
            if align == "center":
                lx = (x0 + x1) / 2.0 - lw / 2.0
            elif align == "right":
                lx = x1 - lw
            else:
                lx = x0

        if abs(letter_spacing) < 0.01:
            tw.append((lx, ly), line, font=font_obj, fontsize=font_size_pt)
            end_x = lx + lw
        else:
            cx = lx
            for ch in line:
                tw.append((cx, ly), ch, font=font_obj, fontsize=font_size_pt)
                cx += font_obj.text_length(ch, fontsize=font_size_pt) + letter_spacing
            end_x = cx - letter_spacing

        max_x_reached = max(max_x_reached, end_x)
        if shape is not None:
            ul_y = ly + max(1.0, font_size_pt * 0.12)
            shape.draw_line((lx, ul_y), (end_x, ul_y))

    tw.write_text(page, color=color_rgb)
    if shape is not None:
        shape.finish(color=color_rgb, width=max(0.6, font_size_pt * 0.06), stroke_opacity=max(0.0, min(1.0, opacity)))
        shape.commit()

    desc = abs(font_obj.descender) if font_obj.descender else 0.2
    final_bbox = (x0, y0, max(x1, max_x_reached), max(y1, final_y + font_size_pt * desc))
    cb = page.cropbox
    crossed = final_bbox[2] > cb.x1 - 4 or final_bbox[3] > cb.y1 - 4 or final_bbox[0] < cb.x0 + 2
    return crossed, final_bbox


def _draw_shape(page: fitz.Page, item: ShapeItem) -> None:
    stroke_rgb = _hex_to_rgb(item.stroke_hex)
    fill_rgb = _hex_to_rgb(item.fill_hex) if item.fill_hex else None
    opacity = max(0.0, min(1.0, item.opacity))
    shape = page.new_shape()

    if item.kind in ("rect", "whiteout") and item.bbox:
        r = fitz.Rect(item.bbox)
        shape.draw_rect(r)
        if item.kind == "whiteout":
            w_fill = fill_rgb if fill_rgb is not None else (1.0, 1.0, 1.0)
            shape.finish(fill=w_fill, color=None, fill_opacity=opacity)
        else:
            shape.finish(
                color=stroke_rgb if item.stroke_width_pt > 0 else None,
                fill=fill_rgb,
                width=item.stroke_width_pt,
                fill_opacity=opacity,
                stroke_opacity=opacity,
            )
    elif item.kind == "ellipse" and item.bbox:
        r = fitz.Rect(item.bbox)
        shape.draw_oval(r)
        shape.finish(
            color=stroke_rgb if item.stroke_width_pt > 0 else None,
            fill=fill_rgb,
            width=item.stroke_width_pt,
            fill_opacity=opacity,
            stroke_opacity=opacity,
        )
    elif item.kind in ("line", "arrow") and item.points and len(item.points) >= 2:
        p0, p1 = item.points[0], item.points[-1]
        shape.draw_line(p0, p1)
        shape.finish(color=stroke_rgb, width=max(0.5, item.stroke_width_pt), stroke_opacity=opacity, lineCap=1)
        if item.kind == "arrow":
            dx, dy = p1[0] - p0[0], p1[1] - p0[1]
            length = math.hypot(dx, dy)
            if length > 1e-3:
                ux, uy = dx / length, dy / length
                head = max(8.0, item.stroke_width_pt * 4.5)
                wing = head * 0.55
                left_pt = (p1[0] - ux * head + uy * wing, p1[1] - uy * head - ux * wing)
                right_pt = (p1[0] - ux * head - uy * wing, p1[1] - uy * head + ux * wing)
                shape.draw_polyline([left_pt, p1, right_pt, left_pt])
                shape.finish(fill=stroke_rgb, color=stroke_rgb, width=0.5, fill_opacity=opacity, stroke_opacity=opacity)
    else:
        return

    shape.commit()


def _draw_freehand(page: fitz.Page, item: FreehandItem) -> None:
    stroke_rgb = _hex_to_rgb(item.stroke_hex)
    opacity = max(0.0, min(1.0, item.opacity))
    shape = page.new_shape()
    drew = False
    for path in item.paths:
        if len(path.points) >= 2:
            shape.draw_polyline(path.points)
            drew = True
        elif len(path.points) == 1:
            pt = path.points[0]
            r = max(1.0, item.stroke_width_pt / 2.0)
            shape.draw_oval(fitz.Rect(pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r))
            drew = True
    if drew:
        shape.finish(
            color=stroke_rgb,
            width=max(0.5, item.stroke_width_pt),
            stroke_opacity=opacity,
            lineCap=1,
            lineJoin=1,
        )
        shape.commit()


def _rect_close(a: fitz.Rect, b: tuple[float, float, float, float], tol: float = 3.0) -> bool:
    return (
        abs(a.x0 - b[0]) <= tol
        and abs(a.y0 - b[1]) <= tol
        and abs(a.x1 - b[2]) <= tol
        and abs(a.y1 - b[3]) <= tol
    )


def _apply_annotations(page: fitz.Page, edits: list[AnnotationEdit]) -> None:
    if not edits:
        return
    annot_type_to_kind = {
        fitz.PDF_ANNOT_TEXT: "note",
        fitz.PDF_ANNOT_HIGHLIGHT: "highlight",
        fitz.PDF_ANNOT_FREE_TEXT: "freetext",
    }
    existing = list(page.annots() or [])
    removed_xrefs: set[int] = set()

    # Match existing copied annotations by (kind, rounded rect, content) because insert_pdf reassigns xrefs
    for edit in edits:
        if edit.original_rect is None and edit.original_xref is None:
            continue
        target_rect = edit.original_rect or edit.rect
        for annot in existing:
            axref = int(annot.xref)
            if axref in removed_xrefs:
                continue
            akind = annot_type_to_kind.get(annot.type[0] if annot.type else -1)
            if akind != edit.kind:
                continue
            if _rect_close(annot.rect, target_rect, tol=4.0):
                acontent = str((annot.info or {}).get("content", "") or "")
                if edit.original_content is None or acontent == edit.original_content:
                    page.delete_annot(annot)
                    removed_xrefs.add(axref)
                    break

    for edit in edits:
        if edit.deleted:
            continue

        rect = fitz.Rect(edit.rect)
        rgb = _hex_to_rgb(edit.color_hex, (0.98, 0.88, 0.28))
        if edit.kind == "note":
            annot = page.add_text_annot((rect.x0, rect.y0), edit.content)
            annot.set_colors(stroke=rgb)
            annot.update()
        elif edit.kind == "highlight":
            annot = page.add_highlight_annot(rect)
            annot.set_colors(stroke=rgb)
            if edit.content:
                annot.set_info(content=edit.content)
            annot.update()
        elif edit.kind == "freetext":
            annot = page.add_freetext_annot(rect, edit.content, fontsize=11, text_color=(0.06, 0.09, 0.16), fill_color=rgb)
            annot.update()


def _apply_links(page: fitz.Page, edits: list[LinkEdit], total_pages: int) -> None:
    if not edits:
        return
    rot_m = page.rotation_matrix
    # Remove matching original links that were edited/deleted (get_links uses rotated visual coords)
    for edit in edits:
        if edit.original_rect is not None:
            orig_vis = (fitz.Rect(edit.original_rect) * rot_m).normalize()
            for lnk in list(page.get_links()):
                fr = lnk.get("from")
                if fr and abs(fr.x0 - orig_vis.x0) < 4 and abs(fr.y0 - orig_vis.y0) < 4:
                    page.delete_link(lnk)
    for edit in edits:
        if edit.deleted:
            continue
        r_vis = (fitz.Rect(edit.rect) * rot_m).normalize()
        if edit.uri:
            page.insert_link({"kind": fitz.LINK_URI, "from": r_vis, "uri": edit.uri})
        elif edit.target_page_index is not None and 0 <= edit.target_page_index < total_pages:
            page.insert_link({"kind": fitz.LINK_GOTO, "from": r_vis, "page": edit.target_page_index})


def _apply_form_updates(page: fitz.Page, updates: list[FormUpdate]) -> None:
    if not updates:
        return
    for w in page.widgets() or []:
        matched: FormUpdate | None = None
        for u in updates:
            if u.field_name != str(w.field_name):
                continue
            if u.rect is not None:
                if _rect_close(w.rect, u.rect, tol=4.0):
                    matched = u
                    break
            elif w.field_type == fitz.PDF_WIDGET_TYPE_RADIOBUTTON and u.export_value is not None:
                try:
                    if w.on_state() == u.export_value:
                        matched = u
                        break
                except Exception:
                    pass
            else:
                matched = u
        if matched is None:
            continue
        if w.field_type == fitz.PDF_WIDGET_TYPE_CHECKBOX:
            w.field_value = bool(matched.value)
        elif w.field_type == fitz.PDF_WIDGET_TYPE_RADIOBUTTON:
            if isinstance(matched.value, bool):
                w.field_value = w.on_state() if matched.value else "Off"
            else:
                w.field_value = str(matched.value) if matched.value is not None else "Off"
        else:
            w.field_value = "" if matched.value is None else str(matched.value)
        w.update()


def _assemble_page_edits(
    out_doc: fitz.Document,
    page: fitz.Page,
    page_spec: PageSpec,
    page_idx: int,
    session: SessionData,
    manifest: EditManifest,
    fallbacks: dict,
    warnings: list[WarningItem],
) -> None:
    puid = page_spec.page_uid
    text_edits: list[TextEdit] = [e for e in manifest.text_edits if e.page_uid == puid]
    text_adds: list[TextAddition] = [e for e in manifest.text_additions if e.page_uid == puid]
    img_edits: list[ImageEdit] = [e for e in manifest.image_edits if e.page_uid == puid]
    img_adds: list[ImageAddition] = [e for e in manifest.image_additions if e.page_uid == puid]
    shapes: list[ShapeItem] = [e for e in manifest.shapes if e.page_uid == puid]
    freehands: list[FreehandItem] = [e for e in manifest.freehand if e.page_uid == puid]
    links: list[LinkEdit] = [e for e in manifest.links if e.page_uid == puid]
    forms: list[FormUpdate] = [e for e in manifest.form_updates if e.page_uid == puid]
    annots: list[AnnotationEdit] = [e for e in manifest.annotations if e.page_uid == puid]

    # Step 2a: Scoped redaction pass for modified/deleted text (preserves images & vector graphics)
    cb = page.cropbox
    has_text_redactions = False
    for te in text_edits:
        fill_rgb = _hex_to_rgb(te.bg_fill_hex) if te.bg_fill_hex else None
        if fill_rgb is None:
            fill_rgb, is_complex = sample_background_color(page, te.original_bbox)
            if is_complex:
                warnings.append(
                    WarningItem(
                        code="complex_background",
                        message="Edited text sits over a complex image or gradient; background fill may look approximate.",
                        page_num=page_idx,
                        object_id=te.id,
                    )
                )
        r = fitz.Rect(te.original_bbox)
        # Vertical buffer only so tight inline mixed-style neighbors aren't clipped
        r = fitz.Rect(r.x0, r.y0 - 0.5, r.x1, r.y1 + 0.5) & cb
        if not r.is_empty:
            page.add_redact_annot(r, fill=fill_rgb)
            has_text_redactions = True

    if has_text_redactions:
        page.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
        )

    # Step 2b: Scoped redaction pass for replaced/deleted images
    has_img_redactions = False
    for ie in img_edits:
        if ie.deleted or ie.replacement_asset_id or ie.target_bbox != ie.original_bbox:
            r = fitz.Rect(ie.original_bbox) & cb
            if not r.is_empty:
                page.add_redact_annot(r, fill=None)
                has_img_redactions = True

    if has_img_redactions:
        page.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_REMOVE,
            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
        )

    true_redacts = [s for s in shapes if s.kind == "whiteout" and s.true_redact and s.bbox]

    # Step 3: Draw replacement & added text
    for te in text_edits:
        if te.deleted or not te.new_text:
            continue
        font_path, status, resolved_family, missing_chars, b14 = resolve_font_for_text(
            text=te.new_text,
            font_id=te.font_id,
            requested_bold=te.is_bold,
            requested_italic=te.is_italic,
            requested_family=te.fallback_family,
            extracted_fonts=session.extracted_fonts,
            fallbacks=fallbacks,
        )
        if missing_chars:
            joined = "".join(missing_chars[:12])
            warnings.append(
                WarningItem(
                    code="font_fallback",
                    message=f"Font subset lacked '{joined}' — rendered entire span in {resolved_family}.",
                    page_num=page_idx,
                    object_id=te.id,
                )
            )
        crossed, _ = _draw_text_block(
            page,
            text=te.new_text,
            bbox=te.target_bbox,
            is_multiline=te.is_multiline,
            font_path=font_path,
            base14_name=b14,
            font_size_pt=te.font_size_pt,
            color_rgb=_hex_to_rgb(te.color_hex),
            opacity=te.opacity,
            is_underline=te.is_underline,
            align=te.align,
            line_height=te.line_height,
            letter_spacing=te.letter_spacing,
        )
        if crossed:
            warnings.append(
                WarningItem(
                    code="text_overflow_margin",
                    message="Edited text extends past the page margin.",
                    page_num=page_idx,
                    object_id=te.id,
                )
            )

    for ta in text_adds:
        if not ta.new_text:
            continue
        font_path, _status, _fam, _missing, b14 = resolve_font_for_text(
            text=ta.new_text,
            font_id=ta.font_id,
            requested_bold=ta.is_bold,
            requested_italic=ta.is_italic,
            requested_family=ta.fallback_family,
            extracted_fonts=session.extracted_fonts,
            fallbacks=fallbacks,
        )
        crossed, _ = _draw_text_block(
            page,
            text=ta.new_text,
            bbox=ta.target_bbox,
            is_multiline=ta.is_multiline,
            font_path=font_path,
            base14_name=b14,
            font_size_pt=ta.font_size_pt,
            color_rgb=_hex_to_rgb(ta.color_hex),
            opacity=ta.opacity,
            is_underline=ta.is_underline,
            align=ta.align,
            line_height=ta.line_height,
            letter_spacing=ta.letter_spacing,
        )
        if crossed:
            warnings.append(
                WarningItem(
                    code="text_overflow_margin",
                    message="Added text extends past the page margin.",
                    page_num=page_idx,
                    object_id=ta.id,
                )
            )

    # Step 4: Replace / move existing images & insert new images
    for ie in img_edits:
        if ie.deleted:
            continue
        if ie.replacement_asset_id:
            asset = session.assets.get(ie.replacement_asset_id)
            if asset and asset.path.exists():
                page.insert_image(fitz.Rect(ie.target_bbox), filename=str(asset.path), keep_proportion=False)
        elif ie.target_bbox != ie.original_bbox:
            # Extract original image bytes from source doc
            src_path = session.source_docs.get(page_spec.source_doc_id)
            if src_path and src_path.exists():
                src_doc = fitz.open(src_path)
                if session.locked is False and session.password and src_doc.needs_pass:
                    src_doc.authenticate(session.password)
                try:
                    extracted = src_doc.extract_image(ie.xref)
                    if extracted and extracted.get("image"):
                        page.insert_image(fitz.Rect(ie.target_bbox), stream=extracted["image"], keep_proportion=False)
                finally:
                    src_doc.close()

    for ia in img_adds:
        asset = session.assets.get(ia.asset_id)
        if asset and asset.path.exists():
            page.insert_image(fitz.Rect(ia.target_bbox), filename=str(asset.path), rotate=ia.rotation % 360, keep_proportion=False)

    # Step 5: Shapes (visual cover-up whiteout + rect/ellipse/line/arrow) & freehand ink
    for s in shapes:
        if s.kind == "whiteout" and s.true_redact:
            continue
        _draw_shape(page, s)

    for fh in freehands:
        _draw_freehand(page, fh)

    # Step 6: Annotations and form fields (links run in second pass after all pages exist)
    _apply_annotations(page, annots)
    _apply_form_updates(page, forms)

    # Step 6b: True Redact final pass — permanently removes text, images, vector graphics,
    # widgets, annotations, and newly-drawn/edited items intersecting the redaction rect.
    if true_redacts:
        rot_m = page.rotation_matrix
        redact_rects: list[fitz.Rect] = []
        for s in true_redacts:
            r = fitz.Rect(s.bbox) & cb
            if not r.is_empty:
                redact_rects.append(r)
                fill_rgb = _hex_to_rgb(s.fill_hex, (0.0, 0.0, 0.0))
                page.add_redact_annot(r, fill=fill_rgb)
        # Remove intersecting widgets, annotations, and links explicitly
        for w in list(page.widgets() or []):
            if any(w.rect.intersects(rr) for rr in redact_rects):
                page.delete_widget(w)
        for a in list(page.annots() or []):
            if (a.type[0] if a.type else -1) == fitz.PDF_ANNOT_REDACT:
                continue
            if any(a.rect.intersects(rr) for rr in redact_rects):
                page.delete_annot(a)
        for lnk in list(page.get_links()):
            fr = lnk.get("from")
            if fr and any(fr.intersects((rr * rot_m).normalize()) for rr in redact_rects):
                page.delete_link(lnk)
        page.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_REMOVE,
            graphics=fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED,
        )

    # Apply rotation delta if requested (after drawing in unrotated coordinates)
    if page_spec.rotation_delta % 360 != 0:
        page.set_rotation((page.rotation + page_spec.rotation_delta) % 360)


def _build_edited_doc(session: SessionData, manifest: EditManifest) -> tuple[fitz.Document, list[WarningItem]]:
    fallbacks = discover_fallback_fonts()
    warnings: list[WarningItem] = []
    out_doc = fitz.open()
    opened_sources: dict[str, fitz.Document] = {}

    try:
        for src_id, src_path in session.source_docs.items():
            if src_path.exists():
                sdoc = fitz.open(src_path)
                if sdoc.needs_pass and session.password:
                    sdoc.authenticate(session.password)
                opened_sources[src_id] = sdoc

        page_specs = manifest.pages
        if not page_specs:
            # Default: copy all pages from primary doc in order
            first_id = next(iter(opened_sources.keys()), None)
            if first_id:
                sdoc = opened_sources[first_id]
                page_specs = [
                    PageSpec(
                        page_uid=f"{first_id}_p{i}",
                        source_doc_id=first_id,
                        source_page_index=i,
                        width_pt=float(sdoc[i].rect.width),
                        height_pt=float(sdoc[i].rect.height),
                    )
                    for i in range(len(sdoc))
                ]

        for out_idx, pspec in enumerate(page_specs):
            if pspec.is_blank or pspec.source_doc_id not in opened_sources:
                out_page = out_doc.new_page(width=pspec.width_pt, height=pspec.height_pt)
            else:
                src_doc = opened_sources[pspec.source_doc_id]
                if 0 <= pspec.source_page_index < len(src_doc):
                    out_doc.insert_pdf(
                        src_doc,
                        from_page=pspec.source_page_index,
                        to_page=pspec.source_page_index,
                    )
                    out_page = out_doc[-1]
                else:
                    out_page = out_doc.new_page(width=pspec.width_pt, height=pspec.height_pt)

            _assemble_page_edits(out_doc, out_page, pspec, out_idx, session, manifest, fallbacks, warnings)

        # Second pass: apply links once all output pages exist so forward LINK_GOTO targets work
        total_pages = len(out_doc)
        for out_idx, pspec in enumerate(page_specs):
            page_links = [e for e in manifest.links if e.page_uid == pspec.page_uid]
            if page_links:
                _apply_links(out_doc[out_idx], page_links, total_pages)

        # Metadata
        if manifest.metadata is not None:
            current_meta = dict(out_doc.metadata or {})
            for key in ("title", "author", "subject", "keywords"):
                val = getattr(manifest.metadata, key)
                if val is not None:
                    current_meta[key] = val
            out_doc.set_metadata(current_meta)

        return out_doc, warnings
    finally:
        for sdoc in opened_sources.values():
            sdoc.close()


def build_edited_pdf(session: SessionData, manifest: EditManifest) -> tuple[bytes, list[WarningItem]]:
    out_doc, warnings = _build_edited_doc(session, manifest)
    try:
        pdf_bytes = out_doc.tobytes(garbage=3, deflate=True)
        return pdf_bytes, warnings
    finally:
        out_doc.close()


def render_preview_png(
    session: SessionData,
    page_num: int,
    manifest: EditManifest,
    dpi: int = 144,
) -> tuple[bytes, list[WarningItem]]:
    out_doc, warnings = _build_edited_doc(session, manifest)
    try:
        if len(out_doc) == 0:
            raise IndexError("Document has no pages")
        safe_idx = max(0, min(len(out_doc) - 1, page_num))
        pix = out_doc[safe_idx].get_pixmap(dpi=dpi, alpha=False)
        return pix.tobytes("png"), warnings
    finally:
        out_doc.close()

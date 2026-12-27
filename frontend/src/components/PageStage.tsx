import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StickyNote, Trash2 } from 'lucide-react';
import { apiClient } from '../api/client';
import { useEditorStore } from '../store/editorStore';
import type {
  ActiveTool,
  AnnotationEdit,
  BBox,
  PageDescriptor,
  PageSpec,
  ShapeItem,
  TextAddition,
  TextEdit,
} from '../types/pdf';
import {
  bboxToStyle,
  effectivePageSize,
  normalizeBBox,
  ptToPx,
  pxToPt,
  snapValue,
} from '../utils/coords';
import { resolveFontDisplay } from '../utils/fonts';

interface PageStageProps {
  pageSpec: PageSpec;
  pageIndex: number;
  pageDesc: PageDescriptor | undefined;
  activeTool: ActiveTool;
  zoom: number;
  previewMode: boolean;
  previewUrl: string | null;
  onReplaceImageRequest: (pageUid: string, imageId: string, xref: number, bbox: BBox) => void;
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function bboxesDiffer(a: BBox, b: BBox, eps = 0.05): boolean {
  return (
    Math.abs(a[0] - b[0]) > eps ||
    Math.abs(a[1] - b[1]) > eps ||
    Math.abs(a[2] - b[2]) > eps ||
    Math.abs(a[3] - b[3]) > eps
  );
}

function derotateDelta(dx: number, dy: number, rotDeg: number): [number, number] {
  const norm = ((rotDeg % 360) + 360) % 360;
  if (norm === 90) return [dy, -dx];
  if (norm === 180) return [-dx, -dy];
  if (norm === 270) return [-dy, dx];
  return [dx, dy];
}

interface UncontrolledTextSurfaceProps {
  value: string;
  editing: boolean;
  multiline: boolean;
  style: React.CSSProperties;
  onChange: (nextVal: string) => void;
  onEndEdit: () => void;
}

const UncontrolledTextSurface: React.FC<UncontrolledTextSurfaceProps> = ({
  value,
  editing,
  multiline,
  style,
  onChange,
  onEndEdit,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  // Sync DOM text only when entering edit mode or when not focused (e.g. undo/redo)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el && el.innerText !== value) {
      el.innerText = value;
    }
  }, [value, editing]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !editing) return;
    el.innerText = value;
    el.focus();
    const sel = window.getSelection();
    if (sel) {
      sel.selectAllChildren(el);
      sel.collapseToEnd();
    }
  }, [editing]); // intentionally only on edit-mode toggle

  return (
    <div
      ref={ref}
      contentEditable={editing}
      suppressContentEditableWarning
      onInput={(e) => onChange(e.currentTarget.innerText)}
      onBlur={() => {
        if (editing) onEndEdit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onEndEdit();
        }
      }}
      style={{
        ...style,
        whiteSpace: multiline ? 'pre-wrap' : 'pre',
      }}
      className="outline-none w-full min-h-full leading-tight"
    />
  );
};

export const PageStage: React.FC<PageStageProps> = ({
  pageSpec,
  pageIndex,
  pageDesc,
  activeTool,
  zoom,
  previewMode,
  previewUrl,
}) => {
  const sessionId = useEditorStore((s) => s.sessionId);
  const fonts = useEditorStore((s) => s.fonts);
  const loadedFontFamilies = useEditorStore((s) => s.loadedFontFamilies);
  const assetUrls = useEditorStore((s) => s.assetUrls);
  const textEdits = useEditorStore((s) => s.textEdits);
  const textAdditions = useEditorStore((s) => s.textAdditions);
  const imageEdits = useEditorStore((s) => s.imageEdits);
  const imageAdditions = useEditorStore((s) => s.imageAdditions);
  const shapes = useEditorStore((s) => s.shapes);
  const freehand = useEditorStore((s) => s.freehand);
  const annotations = useEditorStore((s) => s.annotations);
  const links = useEditorStore((s) => s.links);
  const formUpdates = useEditorStore((s) => s.formUpdates);
  const selectedRef = useEditorStore((s) => s.selectedRef);
  const editingTextId = useEditorStore((s) => s.editingTextId);

  const setActivePageUid = useEditorStore((s) => s.setActivePageUid);
  const selectObject = useEditorStore((s) => s.selectObject);
  const setEditingTextId = useEditorStore((s) => s.setEditingTextId);
  const ensureTextEdit = useEditorStore((s) => s.ensureTextEdit);
  const updateTextEdit = useEditorStore((s) => s.updateTextEdit);
  const addTextBox = useEditorStore((s) => s.addTextBox);
  const updateTextAddition = useEditorStore((s) => s.updateTextAddition);
  const ensureImageEdit = useEditorStore((s) => s.ensureImageEdit);
  const updateImageEdit = useEditorStore((s) => s.updateImageEdit);
  const updateImageAddition = useEditorStore((s) => s.updateImageAddition);
  const addShape = useEditorStore((s) => s.addShape);
  const updateShape = useEditorStore((s) => s.updateShape);
  const addFreehandStroke = useEditorStore((s) => s.addFreehandStroke);
  const upsertAnnotation = useEditorStore((s) => s.upsertAnnotation);
  const deleteAnnotation = useEditorStore((s) => s.deleteAnnotation);
  const upsertLink = useEditorStore((s) => s.upsertLink);
  const upsertFormUpdate = useEditorStore((s) => s.upsertFormUpdate);
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot);

  const innerStageRef = useRef<HTMLDivElement>(null);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [draftRect, setDraftRect] = useState<BBox | null>(null);
  const [draftPoints, setDraftPoints] = useState<[number, number][] | null>(null);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [isDraggingText, setIsDraggingText] = useState(false);
  const [bakedPreview, setBakedPreview] = useState<{
    key: string;
    url: string;
    ids: Set<string>;
  } | null>(null);
  const bakedUrlRef = useRef<string | null>(null);
  const prevEditingTextIdRef = useRef<string | null>(null);

  const drawStartRef = useRef<[number, number] | null>(null);
  const dragRef = useRef<{
    kind: 'move' | 'resize';
    targetKind: 'text_edit' | 'text_add' | 'image_edit' | 'image_add' | 'shape';
    id: string;
    startClient: [number, number];
    startBBox: BBox;
    handle?: 'se' | 'e' | 's';
    pushed: boolean;
    origRun?: PageDescriptor['text_runs'][number];
    origImg?: PageDescriptor['images'][number];
  } | null>(null);

  const totalRot = ((pageSpec.rotation_delta % 360) + 360) % 360;
  const effSize = effectivePageSize(pageSpec.width_pt, pageSpec.height_pt, totalRot);
  const outerWidthPx = ptToPx(effSize.widthPt, zoom);
  const outerHeightPx = ptToPx(effSize.heightPt, zoom);
  const innerWidthPx = ptToPx(pageSpec.width_pt, zoom);
  const innerHeightPx = ptToPx(pageSpec.height_pt, zoom);

  const puid = pageSpec.page_uid;
  const pageTextEdits = useMemo(
    () => Object.values(textEdits).filter((t) => t.page_uid === puid),
    [textEdits, puid],
  );
  const pageTextAdds = useMemo(() => textAdditions.filter((t) => t.page_uid === puid), [textAdditions, puid]);
  const pageImgAdds = useMemo(() => imageAdditions.filter((i) => i.page_uid === puid), [imageAdditions, puid]);
  const pageShapes = useMemo(() => shapes.filter((s) => s.page_uid === puid), [shapes, puid]);
  const pageFreehand = useMemo(() => freehand.filter((f) => f.page_uid === puid), [freehand, puid]);

  const snapTargetsX = useMemo(() => {
    const xs = [36, pageSpec.width_pt / 2, pageSpec.width_pt - 36];
    pageDesc?.text_runs.forEach((r) => xs.push(r.bbox[0]));
    return xs;
  }, [pageDesc, pageSpec.width_pt]);

  const snapTargetsY = useMemo(() => {
    const ys = [36, pageSpec.height_pt / 2, pageSpec.height_pt - 36];
    pageDesc?.text_runs.forEach((r) => ys.push(r.bbox[1]));
    return ys;
  }, [pageDesc, pageSpec.height_pt]);

  // Maps viewport client coordinates into canonical unrotated PDF page points
  const clientToPdf = (clientX: number, clientY: number): [number, number] => {
    const rect = innerStageRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vx = pxToPt(clientX - cx, zoom);
    const vy = pxToPt(clientY - cy, zoom);
    const [ux, uy] = derotateDelta(vx, vy, totalRot);
    return [ux + pageSpec.width_pt / 2, uy + pageSpec.height_pt / 2];
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const rawDx = e.clientX - drag.startClient[0];
      const rawDy = e.clientY - drag.startClient[1];
      if (!drag.pushed && Math.hypot(rawDx, rawDy) < 2.5) return;

      if (!drag.pushed) {
        pushHistorySnapshot();
        if (drag.targetKind === 'text_edit' && drag.origRun) {
          ensureTextEdit(puid, drag.origRun);
        } else if (drag.targetKind === 'image_edit' && drag.origImg) {
          ensureImageEdit(puid, drag.origImg.id, drag.origImg.xref, drag.origImg.bbox);
        }
        if (drag.targetKind === 'text_edit' || drag.targetKind === 'text_add') {
          setIsDraggingText(true);
        }
        drag.pushed = true;
      }

      const [dxPt, dyPt] = derotateDelta(pxToPt(rawDx, zoom), pxToPt(rawDy, zoom), totalRot);
      const [x0, y0, x1, y1] = drag.startBBox;
      let nextBBox: BBox;

      if (drag.kind === 'move') {
        const w = x1 - x0;
        const h = y1 - y0;
        const sx = snapValue(x0 + dxPt, snapTargetsX, 4);
        const sy = snapValue(y0 + dyPt, snapTargetsY, 4);
        setGuides({ x: sx.guide, y: sy.guide });
        nextBBox = [sx.value, sy.value, sx.value + w, sy.value + h];
      } else {
        setGuides({ x: null, y: null });
        const nx1 = drag.handle === 's' ? x1 : Math.max(x0 + 16, x1 + dxPt);
        const ny1 = drag.handle === 'e' ? y1 : Math.max(y0 + 12, y1 + dyPt);
        nextBBox = [x0, y0, nx1, ny1];
      }

      if (drag.targetKind === 'text_edit') {
        updateTextEdit(drag.id, { target_bbox: nextBBox }, false);
      } else if (drag.targetKind === 'text_add') {
        updateTextAddition(drag.id, { target_bbox: nextBBox }, false);
      } else if (drag.targetKind === 'image_edit') {
        updateImageEdit(drag.id, { target_bbox: nextBBox }, false);
      } else if (drag.targetKind === 'image_add') {
        updateImageAddition(drag.id, { target_bbox: nextBBox }, false);
      } else if (drag.targetKind === 'shape') {
        updateShape(drag.id, { bbox: nextBBox }, false);
      }
    };

    const onUp = () => {
      if (dragRef.current) {
        const wasTextDrag =
          dragRef.current.targetKind === 'text_edit' || dragRef.current.targetKind === 'text_add';
        dragRef.current = null;
        setGuides({ x: null, y: null });
        if (wasTextDrag) {
          setIsDraggingText(false);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [
    zoom,
    totalRot,
    puid,
    snapTargetsX,
    snapTargetsY,
    pushHistorySnapshot,
    ensureTextEdit,
    ensureImageEdit,
    updateTextEdit,
    updateTextAddition,
    updateImageEdit,
    updateImageAddition,
    updateShape,
  ]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (previewMode) return;
    setActivePageUid(puid);
    if (e.target !== innerStageRef.current && (e.target as HTMLElement).dataset.role !== 'backdrop') {
      return;
    }

    const pt = clientToPdf(e.clientX, e.clientY);

    if (activeTool === 'select') {
      selectObject(null);
      setEditingTextId(null);
      setOpenNoteId(null);
      return;
    }

    if (activeTool === 'text') {
      const box: TextAddition = {
        id: uid('txt'),
        page_uid: puid,
        target_bbox: [pt[0], pt[1], Math.min(pageSpec.width_pt - 24, pt[0] + 180), pt[1] + 28],
        new_text: 'Type here',
        is_multiline: true,
        font_id: null,
        fallback_family: 'Arial',
        font_size_pt: 14,
        color_hex: '#0F172A',
        opacity: 1,
        is_bold: false,
        is_italic: false,
        is_underline: false,
        align: 'left',
        line_height: 1.25,
        letter_spacing: 0,
      };
      addTextBox(box);
      return;
    }

    if (activeTool === 'note') {
      const noteId = uid('note');
      upsertAnnotation({
        id: noteId,
        page_uid: puid,
        kind: 'note',
        rect: [pt[0], pt[1], pt[0] + 24, pt[1] + 24],
        content: 'New note',
        color_hex: '#FDE047',
        deleted: false,
      });
      selectObject({ kind: 'annotation', id: noteId, page_uid: puid });
      setOpenNoteId(noteId);
      return;
    }

    if (
      activeTool === 'rect' ||
      activeTool === 'ellipse' ||
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'whiteout' ||
      activeTool === 'highlight' ||
      activeTool === 'link'
    ) {
      drawStartRef.current = pt;
      setDraftRect([pt[0], pt[1], pt[0], pt[1]]);
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'draw') {
      setDraftPoints([pt]);
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (previewMode) return;
    if (drawStartRef.current) {
      const pt = clientToPdf(e.clientX, e.clientY);
      if (activeTool === 'line' || activeTool === 'arrow') {
        setDraftRect([drawStartRef.current[0], drawStartRef.current[1], pt[0], pt[1]]);
      } else {
        setDraftRect(normalizeBBox(drawStartRef.current, pt));
      }
      return;
    }
    if (draftPoints && activeTool === 'draw') {
      const pt = clientToPdf(e.clientX, e.clientY);
      setDraftPoints((prev) => (prev ? [...prev, pt] : [pt]));
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (previewMode) return;
    if (drawStartRef.current && draftRect) {
      const [x0, y0, x1, y1] = draftRect;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      drawStartRef.current = null;
      setDraftRect(null);

      if (dist >= 6) {
        if (activeTool === 'line' || activeTool === 'arrow') {
          const item: ShapeItem = {
            id: uid('sh'),
            page_uid: puid,
            kind: activeTool,
            true_redact: false,
            points: [
              [x0, y0],
              [x1, y1],
            ],
            stroke_hex: activeTool === 'arrow' ? '#2563EB' : '#1E293B',
            stroke_width_pt: 2,
            fill_hex: null,
            opacity: 1,
          };
          addShape(item);
        } else if (activeTool === 'rect' || activeTool === 'ellipse' || activeTool === 'whiteout') {
          const item: ShapeItem = {
            id: uid('sh'),
            page_uid: puid,
            kind: activeTool,
            true_redact: false,
            bbox: [x0, y0, x1, y1],
            stroke_hex: activeTool === 'whiteout' ? '#FFFFFF' : '#2563EB',
            stroke_width_pt: activeTool === 'whiteout' ? 0 : 1.5,
            fill_hex: activeTool === 'whiteout' ? '#FFFFFF' : null,
            opacity: 1,
          };
          addShape(item);
        } else if (activeTool === 'highlight') {
          const id = uid('hl');
          upsertAnnotation({
            id,
            page_uid: puid,
            kind: 'highlight',
            rect: [x0, y0, x1, y1],
            content: '',
            color_hex: '#FDE047',
            deleted: false,
          });
          selectObject({ kind: 'annotation', id, page_uid: puid });
        } else if (activeTool === 'link') {
          const id = uid('lnk');
          upsertLink({
            id,
            page_uid: puid,
            rect: [x0, y0, x1, y1],
            uri: 'https://example.com',
            deleted: false,
          });
          selectObject({ kind: 'link', id, page_uid: puid });
        }
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      return;
    }

    if (draftPoints && activeTool === 'draw') {
      if (draftPoints.length >= 2) {
        addFreehandStroke({
          id: uid('fh'),
          page_uid: puid,
          paths: [{ points: draftPoints }],
          stroke_hex: '#0F172A',
          stroke_width_pt: 2,
          opacity: 1,
        });
      }
      setDraftPoints(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const renderCursor =
    activeTool === 'pan'
      ? 'cursor-grab'
      : activeTool === 'text'
        ? 'cursor-text'
        : activeTool === 'select'
          ? 'cursor-default'
          : 'cursor-crosshair';

  const visibleAnnotations = useMemo(() => {
    const out: AnnotationEdit[] = [];
    const seen = new Set<string>();
    for (const orig of pageDesc?.annotations ?? []) {
      const ov = annotations[orig.id];
      if (ov) {
        seen.add(orig.id);
        if (!ov.deleted) out.push(ov);
      } else {
        out.push({
          id: orig.id,
          page_uid: puid,
          original_xref: orig.xref,
          original_rect: orig.rect,
          original_content: orig.content,
          kind: orig.kind,
          rect: orig.rect,
          content: orig.content,
          color_hex: orig.color_hex,
          deleted: false,
        });
      }
    }
    for (const item of Object.values(annotations)) {
      if (item.page_uid === puid && !seen.has(item.id) && !item.deleted) {
        out.push(item);
      }
    }
    return out;
  }, [pageDesc, annotations, puid]);

  const visibleLinks = useMemo(() => {
    const out: { id: string; rect: BBox; uri?: string | null; target_page_index?: number | null; original_rect?: BBox | null }[] = [];
    const seen = new Set<string>();
    for (const orig of pageDesc?.links ?? []) {
      const ov = links[orig.id];
      if (ov) {
        seen.add(orig.id);
        if (!ov.deleted) out.push(ov);
      } else {
        out.push({ ...orig, original_rect: orig.rect });
      }
    }
    for (const l of Object.values(links)) {
      if (l.page_uid === puid && !seen.has(l.id) && !l.deleted) {
        out.push(l);
      }
    }
    return out;
  }, [pageDesc, links, puid]);

  // Auto-bake committed text edits & additions through PyMuPDF the instant focus leaves
  // so Edit mode shows the exact rendered PDF font, weight, baseline, and kerning without clicking Preview.
  const committedTextEdits = useMemo(
    () => pageTextEdits.filter((t) => t.id !== editingTextId),
    [pageTextEdits, editingTextId],
  );
  const committedTextAdds = useMemo(
    () => pageTextAdds.filter((t) => t.id !== editingTextId),
    [pageTextAdds, editingTextId],
  );
  const bakedKey = useMemo(() => {
    if (committedTextEdits.length === 0 && committedTextAdds.length === 0) return '';
    return JSON.stringify({
      te: committedTextEdits,
      ta: committedTextAdds,
    });
  }, [committedTextEdits, committedTextAdds]);

  useEffect(() => {
    const justBlurred = prevEditingTextIdRef.current !== null && editingTextId === null;
    prevEditingTextIdRef.current = editingTextId;

    if (previewMode || !sessionId || isDraggingText) return;

    if (!bakedKey) {
      if (bakedUrlRef.current) {
        URL.revokeObjectURL(bakedUrlRef.current);
        bakedUrlRef.current = null;
      }
      setBakedPreview(null);
      return;
    }

    if (bakedPreview?.key === bakedKey) return;

    let cancelled = false;
    const delayMs = justBlurred ? 0 : 120;
    const ids = new Set<string>([
      ...committedTextEdits.map((t) => t.id),
      ...committedTextAdds.map((t) => t.id),
    ]);

    const timer = window.setTimeout(async () => {
      try {
        const { blobUrl } = await apiClient.previewPage(
          sessionId,
          0,
          {
            pages: [{ ...pageSpec, rotation_delta: 0 }],
            text_edits: committedTextEdits,
            text_additions: committedTextAdds,
            image_edits: [],
            image_additions: [],
            shapes: [],
            freehand: [],
            links: [],
            form_updates: [],
            annotations: [],
            metadata: null,
          },
          144,
        );
        if (cancelled) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        const prev = bakedUrlRef.current;
        bakedUrlRef.current = blobUrl;
        setBakedPreview({ key: bakedKey, url: blobUrl, ids });
        if (prev && prev !== blobUrl) {
          URL.revokeObjectURL(prev);
        }
      } catch {
        // Keep HTML overlay fallback if preview render fails
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    bakedKey,
    bakedPreview?.key,
    committedTextEdits,
    committedTextAdds,
    editingTextId,
    isDraggingText,
    pageSpec,
    previewMode,
    sessionId,
  ]);

  useEffect(() => {
    return () => {
      if (bakedUrlRef.current) {
        URL.revokeObjectURL(bakedUrlRef.current);
        bakedUrlRef.current = null;
      }
    };
  }, []);

  const hasFreshBaked = Boolean(bakedPreview && bakedPreview.key === bakedKey && !isDraggingText);

  const backdropSrc =
    previewMode && previewUrl
      ? previewUrl
      : bakedPreview?.url
        ? bakedPreview.url
        : !pageSpec.is_blank && sessionId
          ? apiClient.pageRenderUrl(sessionId, pageSpec.source_doc_id, pageSpec.source_page_index, 144)
          : null;

  const isSelected = (kind: string, id: string) =>
    selectedRef?.kind === kind && selectedRef.id === id && selectedRef.page_uid === puid;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-1.5 text-[11px] font-medium text-white/75 frost-text-shadow tabular-nums">
        Page {pageIndex + 1} · {Math.round(effSize.widthPt)} × {Math.round(effSize.heightPt)} pt
        {previewMode && <span className="ml-2 text-[#64D2FF] font-semibold">Final PyMuPDF Preview</span>}
      </div>

      {/* Outer container sized to displayed rotated page dimensions */}
      <div
        style={{ width: outerWidthPx, height: outerHeightPx }}
        className="relative bg-white shadow-[0_20px_50px_rgba(0,0,0,0.45)] border border-white/60 overflow-hidden flex items-center justify-center"
      >
        {previewMode ? (
          backdropSrc ? (
            <img
              src={backdropSrc}
              alt={`Page ${pageIndex + 1} Preview`}
              draggable={false}
              className="w-full h-full object-contain select-none"
            />
          ) : (
            <div className="text-xs text-[#64748B]">Rendering final PDF preview...</div>
          )
        ) : (
          /* Centered unrotated page coordinate frame — backdrop & overlays rotate together */
          <div
            ref={innerStageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            style={{
              width: innerWidthPx,
              height: innerHeightPx,
              transform: totalRot ? `rotate(${totalRot}deg)` : undefined,
              transformOrigin: 'center center',
              flexShrink: 0,
            }}
            className={`relative bg-white ${renderCursor}`}
          >
            {/* 1. Backdrop PNG */}
            {backdropSrc ? (
              <img
                data-role="backdrop"
                src={backdropSrc}
                alt={`Page ${pageIndex + 1}`}
                draggable={false}
                className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
              />
            ) : (
              <div data-role="backdrop" className="absolute inset-0 bg-white pointer-events-none" />
            )}

            {/* Snap guides */}
            {guides.x !== null && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#2563EB] pointer-events-none z-40"
                style={{ left: ptToPx(guides.x, zoom) }}
              />
            )}
            {guides.y !== null && (
              <div
                className="absolute left-0 right-0 h-px bg-[#2563EB] pointer-events-none z-40"
                style={{ top: ptToPx(guides.y, zoom) }}
              />
            )}

            {/* 2. Existing embedded images */}
            {pageDesc?.images.map((img) => {
              const edit = imageEdits[img.id];
              const deleted = edit?.deleted;
              const target = edit?.target_bbox ?? img.bbox;
              const moved = edit ? bboxesDiffer(edit.target_bbox, img.bbox) : false;
              const origBox = bboxToStyle(img.bbox, zoom);
              const box = bboxToStyle(target, zoom);
              const replacementUrl = edit?.replacement_asset_id ? assetUrls[edit.replacement_asset_id] : null;
              const selected = isSelected('image_edit', img.id);

              return (
                <React.Fragment key={img.id}>
                  {(deleted || replacementUrl || moved) && (
                    <div
                      className="absolute bg-white pointer-events-none"
                      style={{ left: origBox.left, top: origBox.top, width: origBox.width, height: origBox.height }}
                    />
                  )}
                  {!deleted && (
                    <div
                      onPointerDown={(e) => {
                        if (activeTool !== 'select') return;
                        e.stopPropagation();
                        setActivePageUid(puid);
                        selectObject({ kind: 'image_edit', id: img.id, page_uid: puid });
                        dragRef.current = {
                          kind: 'move',
                          targetKind: 'image_edit',
                          id: img.id,
                          startClient: [e.clientX, e.clientY],
                          startBBox: [...target],
                          pushed: false,
                          origImg: img,
                        };
                      }}
                      style={{ left: box.left, top: box.top, width: box.width, height: box.height, opacity: edit?.opacity ?? 1 }}
                      className={`absolute ${activeTool === 'select' ? 'hover:outline hover:outline-1 hover:outline-[#2563EB]/60' : 'pointer-events-none'} ${
                        selected ? 'outline outline-2 outline-[#2563EB] z-20' : ''
                      }`}
                    >
                      {replacementUrl && (
                        <img src={replacementUrl} alt="" draggable={false} className="w-full h-full object-fill pointer-events-none" />
                      )}
                      {selected && (
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = {
                              kind: 'resize',
                              targetKind: 'image_edit',
                              id: img.id,
                              startClient: [e.clientX, e.clientY],
                              startBBox: [...target],
                              handle: 'se',
                              pushed: false,
                              origImg: img,
                            };
                          }}
                          className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#2563EB] cursor-nwse-resize"
                        />
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}

            {/* Added images */}
            {pageImgAdds.map((img) => {
              const box = bboxToStyle(img.target_bbox, zoom);
              const url = assetUrls[img.asset_id] || (sessionId ? apiClient.assetUrl(sessionId, img.asset_id) : '');
              const selected = isSelected('image_add', img.id);
              return (
                <div
                  key={img.id}
                  onPointerDown={(e) => {
                    if (activeTool !== 'select') return;
                    e.stopPropagation();
                    setActivePageUid(puid);
                    selectObject({ kind: 'image_add', id: img.id, page_uid: puid });
                    dragRef.current = {
                      kind: 'move',
                      targetKind: 'image_add',
                      id: img.id,
                      startClient: [e.clientX, e.clientY],
                      startBBox: [...img.target_bbox],
                      pushed: false,
                    };
                  }}
                  style={{ left: box.left, top: box.top, width: box.width, height: box.height, opacity: img.opacity }}
                  className={`absolute z-10 ${selected ? 'outline outline-2 outline-[#2563EB] z-20' : 'hover:outline hover:outline-1 hover:outline-[#2563EB]/60'}`}
                >
                  <img src={url} alt="" draggable={false} className="w-full h-full object-fill pointer-events-none" />
                  {selected && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          kind: 'resize',
                          targetKind: 'image_add',
                          id: img.id,
                          startClient: [e.clientX, e.clientY],
                          startBBox: [...img.target_bbox],
                          handle: 'se',
                          pushed: false,
                        };
                      }}
                      className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#2563EB] cursor-nwse-resize"
                    />
                  )}
                </div>
              );
            })}

            {/* 3. Shapes & Freehand SVG layer */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              viewBox={`0 0 ${innerWidthPx} ${innerHeightPx}`}
            >
              {pageShapes
                .filter((s) => s.kind === 'line' || s.kind === 'arrow')
                .map((s) => {
                  const pts = s.points ?? [
                    [0, 0],
                    [0, 0],
                  ];
                  const x1 = ptToPx(pts[0][0], zoom);
                  const y1 = ptToPx(pts[0][1], zoom);
                  const x2 = ptToPx(pts[pts.length - 1][0], zoom);
                  const y2 = ptToPx(pts[pts.length - 1][1], zoom);
                  const sw = ptToPx(s.stroke_width_pt, zoom);
                  const markerId = `arrow_${s.id}`;
                  return (
                    <g key={s.id} opacity={s.opacity}>
                      {s.kind === 'arrow' && (
                        <defs>
                          <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                            <path d="M0,0 L8,4 L0,8 Z" fill={s.stroke_hex} />
                          </marker>
                        </defs>
                      )}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={s.stroke_hex}
                        strokeWidth={Math.max(1, sw)}
                        strokeLinecap="round"
                        markerEnd={s.kind === 'arrow' ? `url(#${markerId})` : undefined}
                        className="pointer-events-auto cursor-pointer"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          selectObject({ kind: 'shape', id: s.id, page_uid: puid });
                        }}
                      />
                    </g>
                  );
                })}

              {pageFreehand.map((fh) =>
                fh.paths.map((path, pi) => {
                  const d = path.points
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${ptToPx(p[0], zoom)} ${ptToPx(p[1], zoom)}`)
                    .join(' ');
                  return (
                    <path
                      key={`${fh.id}_${pi}`}
                      d={d}
                      fill="none"
                      stroke={fh.stroke_hex}
                      strokeWidth={Math.max(1, ptToPx(fh.stroke_width_pt, zoom))}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={fh.opacity}
                      className="pointer-events-auto cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        selectObject({ kind: 'freehand', id: fh.id, page_uid: puid });
                      }}
                    />
                  );
                }),
              )}

              {draftPoints && draftPoints.length >= 2 && (
                <path
                  d={draftPoints
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${ptToPx(p[0], zoom)} ${ptToPx(p[1], zoom)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={Math.max(1.5, ptToPx(2, zoom))}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            {/* Box shapes (rect, ellipse, whiteout) — whiteout/true_redact sit above content layers */}
            {pageShapes
              .filter((s) => (s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'whiteout') && s.bbox)
              .map((s) => {
                const bbox = s.bbox!;
                const box = bboxToStyle(bbox, zoom);
                const selected = isSelected('shape', s.id);
                const zClass = s.kind === 'whiteout' ? (selected ? 'z-[38]' : 'z-[35]') : selected ? 'z-20' : 'z-10';
                return (
                  <div
                    key={s.id}
                    onPointerDown={(e) => {
                      if (activeTool !== 'select') return;
                      e.stopPropagation();
                      selectObject({ kind: 'shape', id: s.id, page_uid: puid });
                      dragRef.current = {
                        kind: 'move',
                        targetKind: 'shape',
                        id: s.id,
                        startClient: [e.clientX, e.clientY],
                        startBBox: [...bbox],
                        pushed: false,
                      };
                    }}
                    style={{
                      left: box.left,
                      top: box.top,
                      width: box.width,
                      height: box.height,
                      opacity: s.opacity,
                      borderRadius: s.kind === 'ellipse' ? '9999px' : undefined,
                      border:
                        s.kind === 'whiteout'
                          ? selected
                            ? '2px solid #2563EB'
                            : s.true_redact
                              ? '1px dashed #DC2626'
                              : '1px dashed #CBD5E1'
                          : `${Math.max(0, ptToPx(s.stroke_width_pt, zoom))}px solid ${s.stroke_hex}`,
                      backgroundColor:
                        s.kind === 'whiteout'
                          ? s.true_redact
                            ? undefined
                            : s.fill_hex ?? '#FFFFFF'
                          : s.fill_hex ?? 'transparent',
                    }}
                    className={`absolute ${zClass} ${s.kind === 'whiteout' && s.true_redact ? 'true-redact-hatch' : ''} ${
                      selected ? 'ring-2 ring-[#2563EB]' : ''
                    }`}
                  >
                    {s.kind === 'whiteout' && s.true_redact && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-white bg-[#DC2626]/90 px-1 rounded-br">
                        REDACT
                      </span>
                    )}
                    {selected && (
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            kind: 'resize',
                            targetKind: 'shape',
                            id: s.id,
                            startClient: [e.clientX, e.clientY],
                            startBBox: [...bbox],
                            handle: 'se',
                            pushed: false,
                          };
                        }}
                        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#2563EB] cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}

            {/* Draft previews */}
            {draftRect && (activeTool === 'line' || activeTool === 'arrow') && (
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-40">
                <line
                  x1={ptToPx(draftRect[0], zoom)}
                  y1={ptToPx(draftRect[1], zoom)}
                  x2={ptToPx(draftRect[2], zoom)}
                  y2={ptToPx(draftRect[3], zoom)}
                  stroke="#2563EB"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
              </svg>
            )}
            {draftRect && activeTool !== 'line' && activeTool !== 'arrow' && (
              <div
                style={{
                  left: ptToPx(draftRect[0], zoom),
                  top: ptToPx(draftRect[1], zoom),
                  width: ptToPx(draftRect[2] - draftRect[0], zoom),
                  height: ptToPx(draftRect[3] - draftRect[1], zoom),
                  borderRadius: activeTool === 'ellipse' ? '9999px' : undefined,
                }}
                className="absolute border-2 border-dashed border-[#2563EB] bg-[#2563EB]/10 pointer-events-none z-40"
              />
            )}

            {/* 4. Existing PDF Text Runs (live click-to-edit) */}
            {pageDesc?.text_runs.map((run) => {
              const edit: TextEdit | undefined = textEdits[run.id];
              const isModified = Boolean(edit);
              const deleted = edit?.deleted ?? false;
              const origBox = bboxToStyle(run.bbox, zoom);
              const activeBBox = edit?.target_bbox ?? run.bbox;
              const box = bboxToStyle(activeBBox, zoom);
              const selected = isSelected('text_edit', run.id);
              const editing = editingTextId === run.id;

              const textVal = edit?.new_text ?? run.text;
              const fontSizePx = ptToPx(edit?.font_size_pt ?? run.font_size_pt, zoom);
              const colorHex = edit?.color_hex ?? run.color_hex;
              const isBold = edit?.is_bold ?? run.is_bold;
              const isItalic = edit?.is_italic ?? run.is_italic;
              const isUnderline = edit?.is_underline ?? false;
              const lineHeight = edit?.line_height ?? run.line_height;
              const letterSpacing = ptToPx(edit?.letter_spacing ?? run.letter_spacing, zoom);
              const align = edit?.align ?? run.align;
              const maskBg = edit?.bg_fill_hex ?? run.bg_fill_hex ?? '#FFFFFF';

              const fontInfo = resolveFontDisplay(
                textVal,
                edit?.font_id ?? run.font_id,
                isBold,
                isItalic,
                edit?.fallback_family ?? null,
                fonts,
                loadedFontFamilies,
              );

              const isBaked =
                !editing &&
                hasFreshBaked &&
                Boolean(bakedPreview?.ids.has(run.id));

              return (
                <React.Fragment key={run.id}>
                  {/* Local sampled-background mask when editing, dragging, or awaiting fresh PyMuPDF render */}
                  {(isModified || editing) && !isBaked && (
                    <div
                      style={{
                        left: origBox.left - 0.5,
                        top: origBox.top - 0.5,
                        width: origBox.width + 1,
                        height: origBox.height + 1,
                        backgroundColor: maskBg,
                      }}
                      className="absolute pointer-events-none z-[12]"
                    />
                  )}

                  {!deleted && (
                    <div
                      onPointerDown={(e) => {
                        if (activeTool !== 'select' || editing) return;
                        e.stopPropagation();
                        setActivePageUid(puid);
                        selectObject({ kind: 'text_edit', id: run.id, page_uid: puid });
                        dragRef.current = {
                          kind: 'move',
                          targetKind: 'text_edit',
                          id: run.id,
                          startClient: [e.clientX, e.clientY],
                          startBBox: [...activeBBox],
                          pushed: false,
                          origRun: run,
                        };
                      }}
                      onDoubleClick={(e) => {
                        if (activeTool !== 'select') return;
                        e.stopPropagation();
                        pushHistorySnapshot();
                        ensureTextEdit(puid, run);
                        selectObject({ kind: 'text_edit', id: run.id, page_uid: puid });
                        setEditingTextId(run.id);
                      }}
                      style={{
                        left: box.left,
                        top: box.top,
                        minWidth: box.width,
                        width: (edit?.is_multiline ?? run.is_multiline) ? box.width : undefined,
                        minHeight: box.height,
                        opacity: edit?.opacity ?? 1,
                        backgroundColor: editing ? maskBg : undefined,
                      }}
                      className={`absolute z-[15] ${
                        editing
                          ? 'outline outline-2 outline-[#2563EB] z-30'
                          : selected
                            ? 'outline outline-1.5 outline-[#2563EB] z-20'
                            : activeTool === 'select'
                              ? 'hover:outline hover:outline-1 hover:outline-[#2563EB]/55 hover:bg-[#2563EB]/[0.03]'
                              : 'pointer-events-none'
                      }`}
                    >
                      {(isModified || editing) && !isBaked && (
                        <UncontrolledTextSurface
                          value={textVal}
                          editing={editing}
                          multiline={edit?.is_multiline ?? run.is_multiline}
                          style={{
                            fontFamily: fontInfo.cssFamily,
                            fontSize: `${fontSizePx}px`,
                            color: colorHex,
                            fontWeight: isBold ? 700 : 400,
                            fontStyle: isItalic ? 'italic' : 'normal',
                            textDecoration: isUnderline ? 'underline' : 'none',
                            lineHeight,
                            letterSpacing: `${letterSpacing}px`,
                            textAlign: align,
                          }}
                          onChange={(val) => updateTextEdit(run.id, { new_text: val }, false)}
                          onEndEdit={() => setEditingTextId(null)}
                        />
                      )}

                      {selected && !editing && (
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = {
                              kind: 'resize',
                              targetKind: 'text_edit',
                              id: run.id,
                              startClient: [e.clientX, e.clientY],
                              startBBox: [...activeBBox],
                              handle: 'e',
                              pushed: false,
                              origRun: run,
                            };
                          }}
                          title="Drag to resize width"
                          className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-4 rounded-sm bg-white border border-[#2563EB] cursor-ew-resize"
                        />
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}

            {/* Added text boxes */}
            {pageTextAdds.map((ta) => {
              const box = bboxToStyle(ta.target_bbox, zoom);
              const selected = isSelected('text_add', ta.id);
              const editing = editingTextId === ta.id;
              const fontInfo = resolveFontDisplay(
                ta.new_text,
                ta.font_id,
                ta.is_bold,
                ta.is_italic,
                ta.fallback_family,
                fonts,
                loadedFontFamilies,
              );
              const isBaked =
                !editing &&
                hasFreshBaked &&
                Boolean(bakedPreview?.ids.has(ta.id));

              return (
                <div
                  key={ta.id}
                  onPointerDown={(e) => {
                    if (activeTool !== 'select' || editing) return;
                    e.stopPropagation();
                    setActivePageUid(puid);
                    selectObject({ kind: 'text_add', id: ta.id, page_uid: puid });
                    dragRef.current = {
                      kind: 'move',
                      targetKind: 'text_add',
                      id: ta.id,
                      startClient: [e.clientX, e.clientY],
                      startBBox: [...ta.target_bbox],
                      pushed: false,
                    };
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    pushHistorySnapshot();
                    selectObject({ kind: 'text_add', id: ta.id, page_uid: puid });
                    setEditingTextId(ta.id);
                  }}
                  style={{
                    left: box.left,
                    top: box.top,
                    width: box.width,
                    minHeight: box.height,
                    opacity: ta.opacity,
                    backgroundColor: editing ? '#FFFFFF' : undefined,
                  }}
                  className={`absolute z-20 ${
                    editing
                      ? 'outline outline-2 outline-[#2563EB] z-30'
                      : selected
                        ? 'outline outline-1.5 outline-[#2563EB]'
                        : 'hover:outline hover:outline-1 hover:outline-[#2563EB]/50'
                  }`}
                >
                  {!isBaked && (
                    <UncontrolledTextSurface
                      value={ta.new_text}
                      editing={editing}
                      multiline
                      style={{
                        fontFamily: fontInfo.cssFamily,
                        fontSize: `${ptToPx(ta.font_size_pt, zoom)}px`,
                        color: ta.color_hex,
                        fontWeight: ta.is_bold ? 700 : 400,
                        fontStyle: ta.is_italic ? 'italic' : 'normal',
                        textDecoration: ta.is_underline ? 'underline' : 'none',
                        lineHeight: ta.line_height,
                        letterSpacing: `${ptToPx(ta.letter_spacing, zoom)}px`,
                        textAlign: ta.align,
                      }}
                      onChange={(val) => updateTextAddition(ta.id, { new_text: val }, false)}
                      onEndEdit={() => setEditingTextId(null)}
                    />
                  )}
                  {selected && !editing && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          kind: 'resize',
                          targetKind: 'text_add',
                          id: ta.id,
                          startClient: [e.clientX, e.clientY],
                          startBBox: [...ta.target_bbox],
                          handle: 'e',
                          pushed: false,
                        };
                      }}
                      className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-4 rounded-sm bg-white border border-[#2563EB] cursor-ew-resize"
                    />
                  )}
                </div>
              );
            })}

            {/* 5. Annotations */}
            {visibleAnnotations.map((ann) => {
              const box = bboxToStyle(ann.rect, zoom);
              const selected = isSelected('annotation', ann.id);
              if (ann.kind === 'highlight') {
                return (
                  <div
                    key={ann.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      upsertAnnotation(ann, false);
                      selectObject({ kind: 'annotation', id: ann.id, page_uid: puid });
                    }}
                    style={{
                      left: box.left,
                      top: box.top,
                      width: box.width,
                      height: box.height,
                      backgroundColor: ann.color_hex,
                    }}
                    className={`absolute opacity-40 mix-blend-multiply z-[14] cursor-pointer ${selected ? 'ring-2 ring-[#2563EB]' : ''}`}
                  />
                );
              }
              return (
                <div key={ann.id} style={{ left: box.left, top: box.top }} className="absolute z-30">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      upsertAnnotation(ann, false);
                      selectObject({ kind: 'annotation', id: ann.id, page_uid: puid });
                      setOpenNoteId(openNoteId === ann.id ? null : ann.id);
                    }}
                    style={{ backgroundColor: ann.color_hex }}
                    className={`w-6 h-6 rounded-md shadow-sm border border-black/15 flex items-center justify-center text-[#1E293B] ${
                      selected ? 'ring-2 ring-[#2563EB]' : ''
                    }`}
                    title={ann.content || 'Sticky note'}
                  >
                    <StickyNote className="w-3.5 h-3.5" />
                  </button>
                  {openNoteId === ann.id && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="mt-1 w-52 bg-[#FEF9C3] border border-[#FDE047] rounded-lg shadow-lg p-2"
                    >
                      <textarea
                        value={ann.content}
                        onChange={(e) => upsertAnnotation({ ...ann, content: e.target.value }, false)}
                        rows={3}
                        className="w-full bg-transparent text-xs text-[#1E293B] outline-none resize-none"
                        placeholder="Note text..."
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            deleteAnnotation(ann.id);
                            setOpenNoteId(null);
                          }}
                          className="text-[#DC2626] p-1 hover:bg-[#FEE2E2] rounded"
                          title="Delete note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* 6. Links */}
            {visibleLinks.map((lnk) => {
              const box = bboxToStyle(lnk.rect, zoom);
              const selected = isSelected('link', lnk.id);
              return (
                <div
                  key={lnk.id}
                  onPointerDown={(e) => {
                    if (activeTool !== 'select' && activeTool !== 'link') return;
                    e.stopPropagation();
                    upsertLink({ ...lnk, page_uid: puid, deleted: false }, false);
                    selectObject({ kind: 'link', id: lnk.id, page_uid: puid });
                  }}
                  title={lnk.uri ?? `Page ${(lnk.target_page_index ?? 0) + 1}`}
                  style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                  className={`absolute z-[13] ${
                    selected
                      ? 'outline outline-2 outline-[#2563EB] bg-[#2563EB]/10'
                      : 'hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#2563EB]/60'
                  }`}
                />
              );
            })}

            {/* 7. Interactive AcroForm fields (value-only editing) */}
            {pageDesc?.form_fields.map((fld) => {
              const box = bboxToStyle(fld.rect, zoom);
              const upd = formUpdates[fld.id];
              const val = upd ? upd.value : fld.value;
              const selected = isSelected('form', fld.id);

              if (fld.field_type === 'checkbox') {
                return (
                  <input
                    key={fld.id}
                    type="checkbox"
                    checked={Boolean(val)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      selectObject({ kind: 'form', id: fld.id, page_uid: puid });
                      upsertFormUpdate({
                        id: fld.id,
                        page_uid: puid,
                        xref: fld.xref,
                        field_name: fld.field_name,
                        field_type: fld.field_type,
                        value: e.target.checked,
                        rect: fld.rect,
                        export_value: fld.export_value,
                      });
                    }}
                    style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                    className={`absolute z-20 accent-[#2563EB] cursor-pointer ${selected ? 'ring-2 ring-[#2563EB]' : ''}`}
                    title={fld.field_name}
                  />
                );
              }

              if (fld.field_type === 'dropdown' || fld.field_type === 'listbox') {
                return (
                  <select
                    key={fld.id}
                    value={String(val ?? '')}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      selectObject({ kind: 'form', id: fld.id, page_uid: puid });
                      upsertFormUpdate({
                        id: fld.id,
                        page_uid: puid,
                        xref: fld.xref,
                        field_name: fld.field_name,
                        field_type: fld.field_type,
                        value: e.target.value,
                        rect: fld.rect,
                        export_value: fld.export_value,
                      });
                    }}
                    style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                    className="absolute z-20 bg-white/95 border border-[#CBD5E1] rounded text-xs px-1"
                    title={fld.field_name}
                  >
                    {fld.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                );
              }

              if (fld.field_type === 'radio') {
                const checked = val === true || (fld.export_value && val === fld.export_value);
                return (
                  <input
                    key={fld.id}
                    type="radio"
                    name={fld.field_name}
                    checked={Boolean(checked)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => {
                      selectObject({ kind: 'form', id: fld.id, page_uid: puid });
                      upsertFormUpdate({
                        id: fld.id,
                        page_uid: puid,
                        xref: fld.xref,
                        field_name: fld.field_name,
                        field_type: fld.field_type,
                        value: fld.export_value || true,
                        rect: fld.rect,
                        export_value: fld.export_value,
                      });
                    }}
                    style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                    className="absolute z-20 accent-[#2563EB] cursor-pointer"
                    title={fld.field_name}
                  />
                );
              }

              return (
                <input
                  key={fld.id}
                  type="text"
                  value={String(val ?? '')}
                  onFocus={() => selectObject({ kind: 'form', id: fld.id, page_uid: puid })}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    upsertFormUpdate({
                      id: fld.id,
                      page_uid: puid,
                      xref: fld.xref,
                      field_name: fld.field_name,
                      field_type: fld.field_type,
                      value: e.target.value,
                      rect: fld.rect,
                      export_value: fld.export_value,
                    })
                  }
                  style={{
                    left: box.left,
                    top: box.top,
                    width: box.width,
                    height: box.height,
                    fontSize: `${Math.max(10, box.height * 0.52)}px`,
                  }}
                  className={`absolute z-20 bg-white/95 border border-[#CBD5E1] hover:border-[#2563EB] focus:border-[#2563EB] rounded-sm px-1.5 text-[#0F172A] ${
                    selected ? 'ring-2 ring-[#2563EB]/40' : ''
                  }`}
                  title={fld.field_name}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

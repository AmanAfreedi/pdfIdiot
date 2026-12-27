import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Italic,
  Pipette,
  ShieldAlert,
  Trash2,
  Underline,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import type { BBox } from '../types/pdf';
import { CURATED_FONT_FAMILIES, resolveFontDisplay } from '../utils/fonts';

interface InspectorProps {
  onReplaceImageFile: (pageUid: string, imageId: string, xref: number, bbox: BBox, file: File) => void;
}

export const Inspector: React.FC<InspectorProps> = ({ onReplaceImageFile }) => {
  const selectedRef = useEditorStore((s) => s.selectedRef);
  const pages = useEditorStore((s) => s.pages);
  const activePageUid = useEditorStore((s) => s.activePageUid);
  const originalPagesByUid = useEditorStore((s) => s.originalPagesByUid);
  const fonts = useEditorStore((s) => s.fonts);
  const loadedFontFamilies = useEditorStore((s) => s.loadedFontFamilies);
  const metadata = useEditorStore((s) => s.metadata);
  const runtimeWarnings = useEditorStore((s) => s.runtimeWarnings);
  const docWarnings = useEditorStore((s) => s.docWarnings);

  const textEdits = useEditorStore((s) => s.textEdits);
  const textAdditions = useEditorStore((s) => s.textAdditions);
  const imageEdits = useEditorStore((s) => s.imageEdits);
  const imageAdditions = useEditorStore((s) => s.imageAdditions);
  const shapes = useEditorStore((s) => s.shapes);
  const freehand = useEditorStore((s) => s.freehand);
  const annotations = useEditorStore((s) => s.annotations);
  const links = useEditorStore((s) => s.links);
  const formUpdates = useEditorStore((s) => s.formUpdates);

  const ensureTextEdit = useEditorStore((s) => s.ensureTextEdit);
  const updateTextEdit = useEditorStore((s) => s.updateTextEdit);
  const deleteTextRun = useEditorStore((s) => s.deleteTextRun);
  const updateTextAddition = useEditorStore((s) => s.updateTextAddition);
  const deleteTextAddition = useEditorStore((s) => s.deleteTextAddition);
  const updateImageEdit = useEditorStore((s) => s.updateImageEdit);
  const updateImageAddition = useEditorStore((s) => s.updateImageAddition);
  const deleteImageAddition = useEditorStore((s) => s.deleteImageAddition);
  const updateShape = useEditorStore((s) => s.updateShape);
  const deleteShape = useEditorStore((s) => s.deleteShape);
  const updateFreehand = useEditorStore((s) => s.updateFreehand);
  const deleteFreehand = useEditorStore((s) => s.deleteFreehand);
  const upsertAnnotation = useEditorStore((s) => s.upsertAnnotation);
  const deleteAnnotation = useEditorStore((s) => s.deleteAnnotation);
  const upsertLink = useEditorStore((s) => s.upsertLink);
  const deleteLink = useEditorStore((s) => s.deleteLink);
  const upsertFormUpdate = useEditorStore((s) => s.upsertFormUpdate);
  const updateMetadata = useEditorStore((s) => s.updateMetadata);

  const [collapsed, setCollapsed] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  if (collapsed) {
    return (
      <aside className="w-10 obsidian-glass rounded-2xl flex flex-col items-center py-2 shrink-0">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Inspector"
          className="w-7 h-7 rounded-full text-slate-200 hover:bg-white/[0.08]/15 flex items-center justify-center transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  const pickColor = async (onPicked: (hex: string) => void) => {
    const win = window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };
    if (win.EyeDropper) {
      try {
        const res = await new win.EyeDropper().open();
        onPicked(res.sRGBHex);
      } catch {
        // cancelled
      }
    }
  };

  const renderBadge = (status: 'exact' | 'subset' | 'fallback', displayName: string, missing: string[]) => {
    const style =
      status === 'exact'
        ? 'bg-emerald-500/18 text-emerald-200 border-emerald-400/30'
        : status === 'subset'
          ? 'bg-amber-500/18 text-amber-200 border-amber-400/30'
          : 'bg-red-500/18 text-red-200 border-red-400/30';
    const label = status === 'exact' ? 'Exact Font' : status === 'subset' ? 'Subset Font' : 'Fallback';
    return (
      <div className={`rounded-lg border px-2 py-1.5 text-[11px] ${style}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">{label}</span>
          <span className="truncate max-w-[140px] opacity-85">{displayName}</span>
        </div>
        {missing.length > 0 && (
          <p className="mt-1 text-[10px] opacity-90">
            Missing from subset: <span className="font-mono font-semibold">{missing.slice(0, 10).join(' ')}</span> — using {displayName} so all glyphs export cleanly.
          </p>
        )}
      </div>
    );
  };

  const renderTextControls = (
    kind: 'text_edit' | 'text_add',
    id: string,
    pageUid: string,
    text: string,
    fontId: string | null,
    fallbackFamily: string | null,
    sizePt: number,
    colorHex: string,
    opacity: number,
    isBold: boolean,
    isItalic: boolean,
    isUnderline: boolean,
    align: 'left' | 'center' | 'right',
    lineHeight: number,
    letterSpacing: number,
    bbox: BBox,
    bgFillHex?: string | null,
  ) => {
    const patch = (p: Record<string, unknown>) => {
      if (kind === 'text_edit') {
        if (!textEdits[id]) {
          const origRun = originalPagesByUid[pageUid]?.text_runs.find((r) => r.id === id);
          if (origRun) ensureTextEdit(pageUid, origRun);
        }
        updateTextEdit(id, p);
      } else {
        updateTextAddition(id, p);
      }
    };

    const fontInfo = resolveFontDisplay(text, fontId, isBold, isItalic, fallbackFamily, fonts, loadedFontFamilies);
    const extractedList = Object.values(fonts);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Text</span>
          <button
            type="button"
            onClick={() => {
              if (kind === 'text_edit') {
                const origRun = originalPagesByUid[pageUid]?.text_runs.find((r) => r.id === id);
                if (origRun) deleteTextRun(pageUid, origRun);
              } else {
                deleteTextAddition(id);
              }
            }}
            className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>

        {renderBadge(fontInfo.status, fontInfo.displayName, fontInfo.missingChars)}

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">Font Family</label>
          <select
            value={fallbackFamily ? `curated:${fallbackFamily}` : fontId ? `pdf:${fontId}` : 'curated:Arial'}
            onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith('pdf:')) {
                const fid = v.slice(4);
                const desc = fonts[fid];
                patch({
                  font_id: fid,
                  fallback_family: null,
                  ...(desc ? { is_bold: desc.is_bold, is_italic: desc.is_italic } : {}),
                });
              } else {
                patch({ fallback_family: v.slice(8) });
              }
            }}
            className="w-full rounded-lg glass-input px-2 py-1.5 text-xs outline-none"
          >
            {extractedList.length > 0 && (
              <optgroup label="Document Fonts">
                {extractedList.map((f) => (
                  <option key={f.font_id} value={`pdf:${f.font_id}`}>
                    {f.base_family} {f.is_subset ? '(subset)' : ''}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Standard Full Fonts">
              {CURATED_FONT_FAMILIES.map((fam) => (
                <option key={fam} value={`curated:${fam}`}>
                  {fam}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Size (pt)</label>
            <input
              type="number"
              min={4}
              max={144}
              step={0.5}
              value={sizePt}
              onChange={(e) => patch({ font_size_pt: Math.max(4, Number(e.target.value) || 12) })}
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Style</label>
            <div className="flex items-center gap-1">
              {[
                { active: isBold, key: 'is_bold', icon: <Bold className="w-3.5 h-3.5" />, label: 'Bold' },
                { active: isItalic, key: 'is_italic', icon: <Italic className="w-3.5 h-3.5" />, label: 'Italic' },
                { active: isUnderline, key: 'is_underline', icon: <Underline className="w-3.5 h-3.5" />, label: 'Underline' },
              ].map((b) => (
                <button
                  key={b.key}
                  type="button"
                  title={b.label}
                  onClick={() => patch({ [b.key]: !b.active })}
                  className={`flex-1 h-[30px] rounded-md border flex items-center justify-center ${
                    b.active
                      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                      : 'bg-white/[0.08]/[0.08] border-white/15 text-slate-300 hover:bg-[#F8FAFC]'
                  }`}
                >
                  {b.icon}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">Text Color</label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={colorHex}
              onChange={(e) => patch({ color_hex: e.target.value })}
              className="w-8 h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
            />
            <input
              type="text"
              value={colorHex}
              onChange={(e) => patch({ color_hex: e.target.value })}
              className="flex-1 rounded-lg border border-white/15 px-2 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              title="Eyedropper"
              onClick={() => pickColor((hex) => patch({ color_hex: hex }))}
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/[0.08]/10 hover:bg-white/[0.08]/15 flex items-center justify-center text-slate-300"
            >
              <Pipette className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {kind === 'text_edit' && (
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Cover Background Override
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={bgFillHex ?? '#FFFFFF'}
                onChange={(e) => patch({ bg_fill_hex: e.target.value })}
                className="w-8 h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
              />
              <button
                type="button"
                onClick={() => patch({ bg_fill_hex: null })}
                className="text-[11px] text-slate-300 hover:text-white px-2 py-1 rounded border border-white/10"
              >
                Auto-sample
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">Alignment</label>
          <div className="flex gap-1">
            {([
              ['left', <AlignLeft className="w-3.5 h-3.5" />],
              ['center', <AlignCenter className="w-3.5 h-3.5" />],
              ['right', <AlignRight className="w-3.5 h-3.5" />],
            ] as const).map(([val, icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => patch({ align: val })}
                className={`flex-1 h-8 rounded-md border flex items-center justify-center ${
                  align === val
                    ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                    : 'bg-white/[0.08]/[0.08] border-white/15 text-slate-300'
                }`}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Line Height</label>
            <input
              type="number"
              min={0.9}
              max={3}
              step={0.05}
              value={lineHeight}
              onChange={(e) => patch({ line_height: Number(e.target.value) || 1.2 })}
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Letter Spacing</label>
            <input
              type="number"
              min={-5}
              max={20}
              step={0.2}
              value={letterSpacing}
              onChange={(e) => patch({ letter_spacing: Number(e.target.value) || 0 })}
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Opacity ({Math.round(opacity * 100)}%)
          </label>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => patch({ opacity: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
          {[
            ['X (pt)', Math.round(bbox[0]), (v: number) => patch({ target_bbox: [v, bbox[1], v + (bbox[2] - bbox[0]), bbox[3]] })],
            ['Y (pt)', Math.round(bbox[1]), (v: number) => patch({ target_bbox: [bbox[0], v, bbox[2], v + (bbox[3] - bbox[1])] })],
            ['W (pt)', Math.round(bbox[2] - bbox[0]), (v: number) => patch({ target_bbox: [bbox[0], bbox[1], bbox[0] + Math.max(12, v), bbox[3]] })],
            ['H (pt)', Math.round(bbox[3] - bbox[1]), (v: number) => patch({ target_bbox: [bbox[0], bbox[1], bbox[2], bbox[1] + Math.max(12, v)] })],
          ].map(([label, val, cb]) => (
            <div key={label as string}>
              <label className="block text-[10px] text-slate-400 mb-0.5">{label as string}</label>
              <input
                type="number"
                value={val as number}
                onChange={(e) => (cb as (n: number) => void)(Number(e.target.value) || 0)}
                className="w-full rounded border border-white/15 px-2 py-1 text-xs tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>
    );
  };

  let body: React.ReactNode = null;

  if (selectedRef?.kind === 'text_edit') {
    const te = textEdits[selectedRef.id];
    const orig = originalPagesByUid[selectedRef.page_uid]?.text_runs.find((r) => r.id === selectedRef.id);
    if (te) {
      body = renderTextControls(
        'text_edit',
        te.id,
        te.page_uid,
        te.new_text,
        te.font_id,
        te.fallback_family,
        te.font_size_pt,
        te.color_hex,
        te.opacity,
        te.is_bold,
        te.is_italic,
        te.is_underline,
        te.align,
        te.line_height,
        te.letter_spacing,
        te.target_bbox,
        te.bg_fill_hex,
      );
    } else if (orig) {
      body = renderTextControls(
        'text_edit',
        orig.id,
        selectedRef.page_uid,
        orig.text,
        orig.font_id,
        null,
        orig.font_size_pt,
        orig.color_hex,
        1,
        orig.is_bold,
        orig.is_italic,
        false,
        orig.align,
        orig.line_height,
        orig.letter_spacing,
        orig.bbox,
        null,
      );
    }
  } else if (selectedRef?.kind === 'text_add') {
    const ta = textAdditions.find((t) => t.id === selectedRef.id);
    if (ta) {
      body = renderTextControls(
        'text_add',
        ta.id,
        ta.page_uid,
        ta.new_text,
        ta.font_id,
        ta.fallback_family,
        ta.font_size_pt,
        ta.color_hex,
        ta.opacity,
        ta.is_bold,
        ta.is_italic,
        ta.is_underline,
        ta.align,
        ta.line_height,
        ta.letter_spacing,
        ta.target_bbox,
      );
    }
  } else if (selectedRef?.kind === 'image_edit') {
    const ie = imageEdits[selectedRef.id];
    if (ie) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Image</span>
            <button
              type="button"
              onClick={() => updateImageEdit(ie.id, { deleted: true })}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            className="w-full h-9 rounded-lg border border-white/15 bg-white/[0.08]/10 hover:bg-white/[0.08]/15 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5" /> Replace Image
          </button>
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onReplaceImageFile(ie.page_uid, ie.id, ie.xref, ie.target_bbox, f);
              e.target.value = '';
            }}
          />
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Opacity ({Math.round(ie.opacity * 100)}%)</label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={ie.opacity}
              onChange={(e) => updateImageEdit(ie.id, { opacity: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'image_add') {
    const ia = imageAdditions.find((i) => i.id === selectedRef.id);
    if (ia) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Added Image</span>
            <button
              type="button"
              onClick={() => deleteImageAddition(ia.id)}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Opacity ({Math.round(ia.opacity * 100)}%)</label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={ia.opacity}
              onChange={(e) => updateImageAddition(ia.id, { opacity: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'shape') {
    const sh = shapes.find((s) => s.id === selectedRef.id);
    if (sh) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white capitalize">
              {sh.kind === 'whiteout' ? 'Whiteout / Redact' : sh.kind}
            </span>
            <button
              type="button"
              onClick={() => deleteShape(sh.id)}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>

          {sh.kind === 'whiteout' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1 p-1 bg-white/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { true_redact: false, fill_hex: '#FFFFFF' })}
                  className={`py-1.5 rounded-md text-[11px] font-medium ${
                    !sh.true_redact ? 'bg-white/[0.08] shadow-xs text-white' : 'text-slate-300'
                  }`}
                >
                  Cover-Up
                </button>
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { true_redact: true, fill_hex: '#000000' })}
                  className={`py-1.5 rounded-md text-[11px] font-medium ${
                    sh.true_redact ? 'bg-red-600 text-white' : 'text-slate-300'
                  }`}
                >
                  True Redact
                </button>
              </div>
              {sh.true_redact && (
                <div className="flex items-start gap-2 rounded-lg bg-red-500/15 border border-red-400/30 p-2 text-[11px] text-red-200">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  Permanently strips underlying text, images, and vector graphics inside this box on export.
                </div>
              )}
            </div>
          )}

          {sh.kind !== 'whiteout' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Stroke</label>
                <input
                  type="color"
                  value={sh.stroke_hex}
                  onChange={(e) => updateShape(sh.id, { stroke_hex: e.target.value })}
                  className="w-full h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Width (pt)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={sh.stroke_width_pt}
                  onChange={(e) => updateShape(sh.id, { stroke_width_pt: Number(e.target.value) || 0 })}
                  className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          {(sh.kind === 'rect' || sh.kind === 'ellipse' || sh.kind === 'whiteout') && (
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Fill Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={sh.fill_hex ?? '#FFFFFF'}
                  onChange={(e) => updateShape(sh.id, { fill_hex: e.target.value })}
                  className="w-8 h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
                />
                {sh.kind !== 'whiteout' && (
                  <button
                    type="button"
                    onClick={() => updateShape(sh.id, { fill_hex: null })}
                    className="text-[11px] px-2 py-1 rounded border border-white/10 text-slate-300"
                  >
                    None
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Opacity ({Math.round(sh.opacity * 100)}%)</label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={sh.opacity}
              onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'freehand') {
    const fh = freehand.find((f) => f.id === selectedRef.id);
    if (fh) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Freehand Stroke</span>
            <button
              type="button"
              onClick={() => deleteFreehand(fh.id)}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Color</label>
              <input
                type="color"
                value={fh.stroke_hex}
                onChange={(e) => updateFreehand(fh.id, { stroke_hex: e.target.value })}
                className="w-full h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Width (pt)</label>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={fh.stroke_width_pt}
                onChange={(e) => updateFreehand(fh.id, { stroke_width_pt: Number(e.target.value) || 1 })}
                className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs tabular-nums"
              />
            </div>
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'annotation') {
    const ann = annotations[selectedRef.id];
    if (ann) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white capitalize">{ann.kind} Annotation</span>
            <button
              type="button"
              onClick={() => deleteAnnotation(ann.id)}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Color</label>
            <input
              type="color"
              value={ann.color_hex}
              onChange={(e) => upsertAnnotation({ ...ann, color_hex: e.target.value })}
              className="w-10 h-8 rounded border border-white/15 cursor-pointer p-0.5 bg-white/[0.08]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Comment / Content</label>
            <textarea
              rows={4}
              value={ann.content}
              onChange={(e) => upsertAnnotation({ ...ann, content: e.target.value }, false)}
              className="w-full rounded-lg border border-white/15 p-2 text-xs"
            />
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'link') {
    const lnk = links[selectedRef.id];
    if (lnk) {
      body = (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Link</span>
            <button
              type="button"
              onClick={() => deleteLink(lnk.id)}
              className="text-xs text-red-300 hover:bg-red-500/20 px-2 py-1 rounded-md inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">URL (URI)</label>
            <input
              type="url"
              value={lnk.uri ?? ''}
              onChange={(e) => upsertLink({ ...lnk, uri: e.target.value, target_page_index: null })}
              placeholder="https://example.com"
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Or Jump to Page #</label>
            <input
              type="number"
              min={1}
              max={pages.length}
              value={lnk.target_page_index != null ? lnk.target_page_index + 1 : ''}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (n >= 1 && n <= pages.length) {
                  upsertLink({ ...lnk, uri: null, target_page_index: n - 1 });
                }
              }}
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs"
            />
          </div>
        </div>
      );
    }
  } else if (selectedRef?.kind === 'form') {
    const orig = originalPagesByUid[selectedRef.page_uid]?.form_fields.find((f) => f.id === selectedRef.id);
    const upd = formUpdates[selectedRef.id];
    if (orig) {
      const val = upd ? upd.value : orig.value;
      body = (
        <div className="space-y-3">
          <span className="text-xs font-semibold text-white block">Form Field</span>
          <div className="text-[11px] text-slate-300">
            <div><span className="font-medium">Name:</span> {orig.field_name}</div>
            <div><span className="font-medium">Type:</span> {orig.field_type}</div>
          </div>
          {orig.field_type === 'checkbox' ? (
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={Boolean(val)}
                onChange={(e) =>
                  upsertFormUpdate({
                    id: orig.id,
                    page_uid: selectedRef.page_uid,
                    xref: orig.xref,
                    field_name: orig.field_name,
                    field_type: orig.field_type,
                    value: e.target.checked,
                    rect: orig.rect,
                    export_value: orig.export_value,
                  })
                }
                className="accent-emerald-400"
              />
              Checked
            </label>
          ) : (
            <input
              type="text"
              value={String(val ?? '')}
              onChange={(e) =>
                upsertFormUpdate({
                  id: orig.id,
                  page_uid: selectedRef.page_uid,
                  xref: orig.xref,
                  field_name: orig.field_name,
                  field_type: orig.field_type,
                  value: e.target.value,
                  rect: orig.rect,
                  export_value: orig.export_value,
                })
              }
              className="w-full rounded-lg border border-white/15 px-2 py-1.5 text-xs"
            />
          )}
          <p className="text-[10px] text-slate-400">
            Form field geometry is locked in V1; values update directly in the exported PDF.
          </p>
        </div>
      );
    }
  }

  // Default: Document metadata + fonts inventory + warnings
  if (!body) {
    const activePage = pages.find((p) => p.page_uid === activePageUid);
    const fontList = Object.values(fonts);
    const allWarnings = [...docWarnings, ...runtimeWarnings];

    body = (
      <div className="space-y-5">
        <div>
          <h3 className="text-xs font-semibold text-white mb-2.5">Document Metadata</h3>
          <div className="space-y-2">
            {([
              ['title', 'Title'],
              ['author', 'Author'],
              ['subject', 'Subject'],
              ['keywords', 'Keywords'],
            ] as const).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-slate-300 mb-0.5">{label}</label>
                <input
                  type="text"
                  value={metadata[key]}
                  onChange={(e) => updateMetadata({ [key]: e.target.value })}
                  className="w-full rounded-lg glass-input px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {activePage && (
          <div className="pt-3 border-t border-white/[0.10]">
            <h3 className="text-xs font-semibold text-white mb-1.5">Active Page</h3>
            <p className="text-[11px] text-slate-300 tabular-nums">
              {Math.round(activePage.width_pt)} × {Math.round(activePage.height_pt)} pt · Rotation{' '}
              {activePage.rotation_delta}°
            </p>
          </div>
        )}

        <div className="pt-3 border-t border-white/[0.10]">
          <h3 className="text-xs font-semibold text-white mb-2">
            Loaded Fonts ({fontList.length})
          </h3>
          {fontList.length === 0 ? (
            <p className="text-[11px] text-slate-400">No embedded fonts detected yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {fontList.map((f) => (
                <div
                  key={f.font_id}
                  className="rounded-xl border border-white/[0.12] bg-white/[0.08]/[0.06] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium text-slate-100 truncate">{f.base_family}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 border ${
                        f.extractable
                          ? f.is_subset
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                            : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                          : 'bg-red-500/20 text-red-200 border-red-400/30'
                      }`}
                    >
                      {f.extractable ? (f.is_subset ? 'SUBSET' : 'EXACT') : 'FALLBACK'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {allWarnings.length > 0 && (
          <div className="pt-3 border-t border-white/[0.10]">
            <h3 className="text-xs font-semibold text-amber-300 mb-2 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Notices ({allWarnings.length})
            </h3>
            <div className="space-y-1.5">
              {allWarnings.map((w, i) => (
                <div
                  key={`${w.code}_${i}`}
                  className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-2.5 py-1.5 text-[11px] text-amber-100"
                >
                  {w.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <aside className="w-[276px] obsidian-glass rounded-2xl flex flex-col shrink-0 overflow-hidden text-slate-100">
      <div className="h-9 px-3 border-b border-white/[0.10] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Inspector
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Inspector"
          className="w-6 h-6 rounded-full text-slate-300 hover:bg-white/[0.08]/15 flex items-center justify-center"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3.5">{body}</div>
    </aside>
  );
};

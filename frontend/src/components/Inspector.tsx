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
      <aside className="w-10 frost-glass ios-sheen rounded-2xl flex flex-col items-center py-2 shrink-0">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Inspector"
          aria-label="Expand Inspector"
          className="relative z-10 w-7 h-7 rounded-full text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors"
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
        ? 'bg-[#30D158]/18 text-[#9BFFB5] border-[#30D158]/35'
        : status === 'subset'
          ? 'bg-[#FF9F0A]/18 text-[#FFE0A3] border-[#FF9F0A]/35'
          : 'bg-[#FF453A]/20 text-[#FFC2BE] border-[#FF453A]/35';
    const label = status === 'exact' ? 'Exact Font' : status === 'subset' ? 'Subset Font' : 'Fallback';
    return (
      <div className={`rounded-xl border backdrop-blur-md px-2.5 py-2 text-[11px] ${style}`}>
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
          <span className="text-xs font-semibold text-white frost-text-shadow">Text</span>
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
            className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>

        {renderBadge(fontInfo.status, fontInfo.displayName, fontInfo.missingChars)}

        <div>
          <label className="block text-[11px] font-medium text-white/75 mb-1">Font Family</label>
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
            className="w-full rounded-lg frost-input px-2 py-1.5 text-xs outline-none"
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
            <label className="block text-[11px] font-medium text-white/75 mb-1">Size (pt)</label>
            <input
              type="number"
              min={4}
              max={144}
              step={0.5}
              value={sizePt}
              onChange={(e) => patch({ font_size_pt: Math.max(4, Number(e.target.value) || 12) })}
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs tabular-nums outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Style</label>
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
                  aria-label={b.label}
                  aria-pressed={b.active}
                  onClick={() => patch({ [b.key]: !b.active })}
                  className={`flex-1 h-[30px] rounded-lg border flex items-center justify-center transition-colors ${
                    b.active
                      ? 'bg-white border-white text-[#007AFF] shadow-xs'
                      : 'bg-white/10 border-white/20 text-white/85 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  {b.icon}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-white/75 mb-1">Text Color</label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={colorHex}
              onChange={(e) => patch({ color_hex: e.target.value })}
              className="w-8 h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
            />
            <input
              type="text"
              value={colorHex}
              onChange={(e) => patch({ color_hex: e.target.value })}
              className="flex-1 rounded-lg frost-input px-2 py-1.5 text-xs font-mono outline-none"
            />
            <button
              type="button"
              title="Eyedropper"
              aria-label="Pick color from screen"
              onClick={() => pickColor((hex) => patch({ color_hex: hex }))}
              className="w-8 h-8 rounded-lg border border-white/22 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/85 hover:text-white transition-colors"
            >
              <Pipette className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {kind === 'text_edit' && (
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">
              Cover Background Override
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={bgFillHex ?? '#FFFFFF'}
                onChange={(e) => patch({ bg_fill_hex: e.target.value })}
                className="w-8 h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
              />
              <button
                type="button"
                onClick={() => patch({ bg_fill_hex: null })}
                className="text-[11px] text-white/80 hover:text-white hover:bg-white/15 px-2.5 py-1.5 rounded-lg border border-white/20 transition-colors"
              >
                Auto-sample
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-medium text-white/75 mb-1">Alignment</label>
          <div className="flex gap-1">
            {([
              ['left', <AlignLeft className="w-3.5 h-3.5" />],
              ['center', <AlignCenter className="w-3.5 h-3.5" />],
              ['right', <AlignRight className="w-3.5 h-3.5" />],
            ] as const).map(([val, icon]) => (
              <button
                key={val}
                type="button"
                aria-label={`Align ${val}`}
                aria-pressed={align === val}
                onClick={() => patch({ align: val })}
                className={`flex-1 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                  align === val
                    ? 'bg-white border-white text-[#007AFF] shadow-xs'
                    : 'bg-white/10 border-white/20 text-white/85 hover:bg-white/20 hover:text-white'
                }`}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Line Height</label>
            <input
              type="number"
              min={0.9}
              max={3}
              step={0.05}
              value={lineHeight}
              onChange={(e) => patch({ line_height: Number(e.target.value) || 1.2 })}
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs tabular-nums outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Letter Spacing</label>
            <input
              type="number"
              min={-5}
              max={20}
              step={0.2}
              value={letterSpacing}
              onChange={(e) => patch({ letter_spacing: Number(e.target.value) || 0 })}
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs tabular-nums outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-white/75 mb-1">
            Opacity ({Math.round(opacity * 100)}%)
          </label>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => patch({ opacity: Number(e.target.value) })}
            className="w-full accent-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15">
          {[
            ['X (pt)', Math.round(bbox[0]), (v: number) => patch({ target_bbox: [v, bbox[1], v + (bbox[2] - bbox[0]), bbox[3]] })],
            ['Y (pt)', Math.round(bbox[1]), (v: number) => patch({ target_bbox: [bbox[0], v, bbox[2], v + (bbox[3] - bbox[1])] })],
            ['W (pt)', Math.round(bbox[2] - bbox[0]), (v: number) => patch({ target_bbox: [bbox[0], bbox[1], bbox[0] + Math.max(12, v), bbox[3]] })],
            ['H (pt)', Math.round(bbox[3] - bbox[1]), (v: number) => patch({ target_bbox: [bbox[0], bbox[1], bbox[2], bbox[1] + Math.max(12, v)] })],
          ].map(([label, val, cb]) => (
            <div key={label as string}>
              <label className="block text-[10px] text-white/60 mb-0.5">{label as string}</label>
              <input
                type="number"
                value={val as number}
                onChange={(e) => (cb as (n: number) => void)(Number(e.target.value) || 0)}
                className="w-full rounded-lg frost-input px-2 py-1 text-xs tabular-nums outline-none"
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
            <span className="text-xs font-semibold text-white frost-text-shadow">Image</span>
            <button
              type="button"
              onClick={() => updateImageEdit(ie.id, { deleted: true })}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            className="w-full h-9 rounded-full frost-pill text-white text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#64D2FF]" /> Replace Image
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
            <label className="block text-[11px] font-medium text-white/75 mb-1">
              Opacity ({Math.round(ie.opacity * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={ie.opacity}
              onChange={(e) => updateImageEdit(ie.id, { opacity: Number(e.target.value) })}
              className="w-full accent-white"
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
            <span className="text-xs font-semibold text-white frost-text-shadow">Added Image</span>
            <button
              type="button"
              onClick={() => deleteImageAddition(ia.id)}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">
              Opacity ({Math.round(ia.opacity * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={ia.opacity}
              onChange={(e) => updateImageAddition(ia.id, { opacity: Number(e.target.value) })}
              className="w-full accent-white"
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
            <span className="text-xs font-semibold text-white capitalize frost-text-shadow">
              {sh.kind === 'whiteout' ? 'Whiteout / Redact' : sh.kind}
            </span>
            <button
              type="button"
              onClick={() => deleteShape(sh.id)}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>

          {sh.kind === 'whiteout' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1 p-1 bg-white/10 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { true_redact: false, fill_hex: '#FFFFFF' })}
                  className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    !sh.true_redact ? 'bg-white text-[#1D1D1F] shadow-xs' : 'text-white/75 hover:text-white'
                  }`}
                >
                  Cover-Up
                </button>
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { true_redact: true, fill_hex: '#000000' })}
                  className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    sh.true_redact ? 'bg-[#FF453A] text-white shadow-xs' : 'text-white/75 hover:text-white'
                  }`}
                >
                  True Redact
                </button>
              </div>
              {sh.true_redact && (
                <div className="flex items-start gap-2 rounded-xl bg-[#FF453A]/18 border border-[#FF453A]/35 p-2.5 text-[11px] text-[#FFD0CC]">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  Permanently strips underlying text, images, and vector graphics inside this box on export.
                </div>
              )}
            </div>
          )}

          {sh.kind !== 'whiteout' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-white/75 mb-1">Stroke</label>
                <input
                  type="color"
                  value={sh.stroke_hex}
                  onChange={(e) => updateShape(sh.id, { stroke_hex: e.target.value })}
                  className="w-full h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-white/75 mb-1">Width (pt)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={sh.stroke_width_pt}
                  onChange={(e) => updateShape(sh.id, { stroke_width_pt: Number(e.target.value) || 0 })}
                  className="w-full rounded-lg frost-input px-2 py-1.5 text-xs tabular-nums outline-none"
                />
              </div>
            </div>
          )}

          {(sh.kind === 'rect' || sh.kind === 'ellipse' || sh.kind === 'whiteout') && (
            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">Fill Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={sh.fill_hex ?? '#FFFFFF'}
                  onChange={(e) => updateShape(sh.id, { fill_hex: e.target.value })}
                  className="w-8 h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
                />
                {sh.kind !== 'whiteout' && (
                  <button
                    type="button"
                    onClick={() => updateShape(sh.id, { fill_hex: null })}
                    className="text-[11px] px-2.5 py-1.5 rounded-lg border border-white/20 text-white/80 hover:text-white hover:bg-white/15 transition-colors"
                  >
                    None
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">
              Opacity ({Math.round(sh.opacity * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={sh.opacity}
              onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })}
              className="w-full accent-white"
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
            <span className="text-xs font-semibold text-white frost-text-shadow">Freehand Stroke</span>
            <button
              type="button"
              onClick={() => deleteFreehand(fh.id)}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">Color</label>
              <input
                type="color"
                value={fh.stroke_hex}
                onChange={(e) => updateFreehand(fh.id, { stroke_hex: e.target.value })}
                className="w-full h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">Width (pt)</label>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={fh.stroke_width_pt}
                onChange={(e) => updateFreehand(fh.id, { stroke_width_pt: Number(e.target.value) || 1 })}
                className="w-full rounded-lg frost-input px-2 py-1.5 text-xs tabular-nums outline-none"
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
            <span className="text-xs font-semibold text-white capitalize frost-text-shadow">{ann.kind} Annotation</span>
            <button
              type="button"
              onClick={() => deleteAnnotation(ann.id)}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Color</label>
            <input
              type="color"
              value={ann.color_hex}
              onChange={(e) => upsertAnnotation({ ...ann, color_hex: e.target.value })}
              className="w-10 h-8 rounded-lg border border-white/25 cursor-pointer p-0.5 bg-white/15"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Comment / Content</label>
            <textarea
              rows={4}
              value={ann.content}
              onChange={(e) => upsertAnnotation({ ...ann, content: e.target.value }, false)}
              className="w-full rounded-lg frost-input p-2 text-xs outline-none"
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
            <span className="text-xs font-semibold text-white frost-text-shadow">Link</span>
            <button
              type="button"
              onClick={() => deleteLink(lnk.id)}
              className="text-xs text-[#FF8A80] hover:bg-[#FF453A]/20 px-2 py-1 rounded-lg inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">URL (URI)</label>
            <input
              type="url"
              value={lnk.uri ?? ''}
              onChange={(e) => upsertLink({ ...lnk, uri: e.target.value, target_page_index: null })}
              placeholder="https://example.com"
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-white/75 mb-1">Or Jump to Page #</label>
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
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs outline-none"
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
          <span className="text-xs font-semibold text-white frost-text-shadow block">Form Field</span>
          <div className="text-[11px] text-white/75">
            <div><span className="font-medium text-white">Name:</span> {orig.field_name}</div>
            <div><span className="font-medium text-white">Type:</span> {orig.field_type}</div>
          </div>
          {orig.field_type === 'checkbox' ? (
            <label className="flex items-center gap-2 text-xs text-white">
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
                className="accent-white"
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
              className="w-full rounded-lg frost-input px-2 py-1.5 text-xs outline-none"
            />
          )}
          <p className="text-[10px] text-white/60">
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
          <h3 className="text-xs font-semibold text-white frost-text-shadow mb-2.5">Document Metadata</h3>
          <div className="space-y-2">
            {([
              ['title', 'Title'],
              ['author', 'Author'],
              ['subject', 'Subject'],
              ['keywords', 'Keywords'],
            ] as const).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-white/70 mb-0.5">{label}</label>
                <input
                  type="text"
                  value={metadata[key]}
                  onChange={(e) => updateMetadata({ [key]: e.target.value })}
                  className="w-full rounded-lg frost-input px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {activePage && (
          <div className="pt-3 border-t border-white/15">
            <h3 className="text-xs font-semibold text-white frost-text-shadow mb-1.5">Active Page</h3>
            <p className="text-[11px] text-white/75 tabular-nums">
              {Math.round(activePage.width_pt)} × {Math.round(activePage.height_pt)} pt · Rotation{' '}
              {activePage.rotation_delta}°
            </p>
          </div>
        )}

        <div className="pt-3 border-t border-white/15">
          <h3 className="text-xs font-semibold text-white frost-text-shadow mb-2">
            Loaded Fonts ({fontList.length})
          </h3>
          {fontList.length === 0 ? (
            <p className="text-[11px] text-white/60">No embedded fonts detected yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {fontList.map((f) => (
                <div
                  key={f.font_id}
                  className="rounded-xl border border-white/16 bg-white/[0.07] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium text-white truncate">{f.base_family}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 border ${
                        f.extractable
                          ? f.is_subset
                            ? 'bg-[#FF9F0A]/18 text-[#FFE0A3] border-[#FF9F0A]/35'
                            : 'bg-[#30D158]/18 text-[#9BFFB5] border-[#30D158]/35'
                          : 'bg-[#FF453A]/20 text-[#FFC2BE] border-[#FF453A]/35'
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
          <div className="pt-3 border-t border-white/15">
            <h3 className="text-xs font-semibold text-[#FFD60A] mb-2 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Notices ({allWarnings.length})
            </h3>
            <div className="space-y-1.5">
              {allWarnings.map((w, i) => (
                <div
                  key={`${w.code}_${i}`}
                  className="rounded-xl bg-[#FF9F0A]/18 border border-[#FF9F0A]/32 px-2.5 py-1.5 text-[11px] text-[#FFE8B8]"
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
    <aside className="w-[276px] frost-glass ios-sheen rounded-[24px] flex flex-col shrink-0 overflow-hidden text-white">
      <div className="relative z-10 h-10 px-3.5 border-b border-white/15 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75 frost-text-shadow">
          Inspector
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Inspector"
          aria-label="Collapse Inspector"
          className="w-6 h-6 rounded-full text-white/75 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="relative z-10 flex-1 overflow-y-auto p-3.5">{body}</div>
    </aside>
  );
};

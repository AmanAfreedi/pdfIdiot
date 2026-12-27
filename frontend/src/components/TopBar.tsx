import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Circle,
  Eraser,
  Eye,
  FileText,
  Hand,
  Highlighter,
  ImagePlus,
  Link2,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  Square,
  StickyNote,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GlassActionButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass';
import type { ActiveTool } from '../types/pdf';
import { useEditorStore } from '../store/editorStore';

interface TopBarProps {
  exporting: boolean;
  onExport: () => Promise<void>;
  onUploadImage: (file: File) => void;
  onFitWidth: () => void;
  onCloseDoc: () => void;
}

const SHAPE_TOOLS: { tool: ActiveTool; label: string; icon: React.ReactNode }[] = [
  { tool: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
  { tool: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" /> },
  { tool: 'line', label: 'Line', icon: <Minus className="w-4 h-4" /> },
  { tool: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  onExport,
  onUploadImage,
  onFitWidth,
  onCloseDoc,
}) => {
  const filename = useEditorStore((s) => s.filename);
  const setFilename = useEditorStore((s) => s.setFilename);
  const pageCount = useEditorStore((s) => s.pages.length);
  const activeTool = useEditorStore((s) => s.activeTool);
  const setTool = useEditorStore((s) => s.setTool);
  const zoom = useEditorStore((s) => s.zoom);
  const setZoom = useEditorStore((s) => s.setZoom);
  const previewMode = useEditorStore((s) => s.previewMode);
  const setPreviewMode = useEditorStore((s) => s.setPreviewMode);
  const pastLen = useEditorStore((s) => s.past.length);
  const futureLen = useEditorStore((s) => s.future.length);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const [shapesOpen, setShapesOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const isShapeActive = SHAPE_TOOLS.some((t) => t.tool === activeTool);

  const toolItem = (tool: ActiveTool, label: string, icon: React.ReactNode, accent?: string) => {
    const active = activeTool === tool;
    return (
      <GlassButtonGroupItem
        key={tool}
        aria-label={label}
        aria-pressed={active}
        title={label}
        onClick={() => setTool(tool)}
        className={
          active
            ? `${accent ?? '!bg-white'} ${accent ? '!text-white' : '!text-[#007AFF]'} shadow-xs`
            : '!text-white/85 hover:!text-white'
        }
      >
        {icon}
      </GlassButtonGroupItem>
    );
  };

  return (
    <div className="px-2 sm:px-3 pt-2 sm:pt-2.5 pb-1.5 shrink-0 z-30">
      {/* Unified Clear Glass Editor Navbar — stacks cleanly into 2 slim rows on mobile */}
      <header className="frost-glass-strong ios-sheen rounded-[24px] md:rounded-full px-2 py-1.5 md:h-[54px] md:py-0 md:pl-2.5 md:pr-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 select-none">
        {/* Left: Home badge + filename + page pill */}
        <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1 md:flex-initial md:max-w-[260px]">
          <button
            type="button"
            onClick={onCloseDoc}
            title="Back to Home"
            aria-label="Back to Home"
            className="h-8 w-8 rounded-full bg-white/95 text-[#007AFF] flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(0,0,0,0.28)] hover:scale-105 transition-transform"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            aria-label="Document filename"
            className="text-[12.5px] sm:text-[13px] font-semibold text-white frost-text-shadow bg-transparent hover:bg-white/10 focus:bg-white/14 rounded-lg px-1.5 sm:px-2 py-1 truncate min-w-0 w-full border border-transparent focus:border-white/25 outline-none"
          />
          <span className="hidden lg:inline-flex shrink-0 rounded-full bg-white/10 border border-white/16 px-2 py-0.5 text-[10px] font-semibold text-white/88 tabular-nums">
            {pageCount}p
          </span>
        </div>

        {/* Right actions (stays beside filename on mobile row 1; rightmost on desktop) */}
        <div className="relative z-10 flex items-center gap-1.5 shrink-0 md:order-3">
          <div className="hidden lg:inline-flex items-center h-8 rounded-full bg-black/20 border border-white/14 backdrop-blur-md px-1">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom(zoom - 0.15)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onFitWidth}
              title="Fit width"
              className="px-1.5 text-[11.5px] font-semibold text-white frost-text-shadow tabular-nums min-w-[44px]"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom(zoom + 0.15)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            aria-pressed={previewMode}
            className={`h-8 px-2.5 sm:px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-all ${
              previewMode
                ? 'bg-[#30D158] text-white shadow-[0_4px_12px_-2px_rgba(48,209,88,0.5)]'
                : 'frost-pill text-white frost-text-shadow'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{previewMode ? 'Edit' : 'Preview'}</span>
          </button>

          <GlassActionButton
            material="tinted"
            size="sm"
            className="bg-[#0A84FF] text-white shadow-[0_4px_14px_-2px_rgba(10,132,255,0.5)]"
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Retry"
            resetAfter={2000}
            onAction={onExport}
          >
            Export
          </GlassActionButton>
        </div>

        {/* Center tool dock (full-width scrollable row 2 on mobile; centered on desktop) */}
        <div className="relative z-10 w-full md:w-auto md:order-2 flex items-center md:justify-center overflow-x-auto no-scrollbar py-0.5">
          <GlassButtonGroup
            aria-label="Editing tools"
            size="sm"
            material="tinted"
            className="bg-black/18 text-white border border-white/14 backdrop-blur-md shrink-0"
          >
            <GlassButtonGroupItem
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              disabled={pastLen === 0}
              onClick={undo}
              className="!text-white/80 hover:!text-white"
            >
              <Undo2 />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="Redo"
              title="Redo (Ctrl+Y)"
              disabled={futureLen === 0}
              onClick={redo}
              className="!text-white/80 hover:!text-white"
            >
              <Redo2 />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator className="bg-white/15" />
            {toolItem('select', 'Select / Edit Text', <MousePointer2 />)}
            {toolItem('text', 'Add Text Box', <Type />)}
            <GlassButtonGroupItem
              aria-label="Insert Image"
              title="Insert Image"
              onClick={() => imageInputRef.current?.click()}
              className="!text-white/85 hover:!text-white"
            >
              <ImagePlus />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="Shapes"
              title="Shapes"
              onClick={() => setShapesOpen((v) => !v)}
              className={isShapeActive ? '!bg-white !text-[#007AFF]' : '!text-white/85 hover:!text-white'}
            >
              <span className="inline-flex items-center gap-0.5">
                {SHAPE_TOOLS.find((t) => t.tool === activeTool)?.icon ?? <Square className="w-3.5 h-3.5" />}
                <ChevronDown className="w-2.5 h-2.5" />
              </span>
            </GlassButtonGroupItem>
            {toolItem('draw', 'Draw / Signature', <PenTool />)}
            {toolItem('highlight', 'Highlight Annotation', <Highlighter />, '!bg-[#FF9F0A]')}
            {toolItem('note', 'Sticky Note Annotation', <StickyNote />, '!bg-[#FF9F0A]')}
            {toolItem('whiteout', 'Whiteout / True Redact', <Eraser />, '!bg-[#FF453A]')}
            {toolItem('link', 'Add / Edit Link', <Link2 />, '!bg-[#0A84FF]')}
            {toolItem('pan', 'Pan (or hold Space)', <Hand />)}
          </GlassButtonGroup>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImage(file);
              e.target.value = '';
            }}
          />

          {shapesOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShapesOpen(false)} />
              <div className="fixed top-[106px] md:top-[66px] left-1/2 -translate-x-1/2 z-50 frost-glass-strong ios-sheen rounded-2xl p-1.5 min-w-[156px]">
                {SHAPE_TOOLS.map((st) => (
                  <button
                    key={st.tool}
                    type="button"
                    onClick={() => {
                      setTool(st.tool);
                      setShapesOpen(false);
                    }}
                    className={`relative z-10 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      activeTool === st.tool
                        ? 'bg-white text-[#007AFF]'
                        : 'text-white/90 hover:bg-white/12'
                    }`}
                  >
                    {st.icon}
                    {st.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </header>
    </div>
  );
};

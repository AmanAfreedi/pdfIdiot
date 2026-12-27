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
            ? `${accent ?? '!bg-[#007AFF]'} !text-white shadow-xs`
            : '!text-[#3A3A3C] hover:!text-[#007AFF]'
        }
      >
        {icon}
      </GlassButtonGroupItem>
    );
  };

  return (
    <div className="px-3 pt-2.5 pb-1.5 shrink-0 z-30">
      {/* Authentic iOS Liquid Glass Unified Editor Navbar */}
      <header className="h-[54px] frost-glass-strong ios-sheen rounded-full pl-2.5 pr-2 flex items-center justify-between gap-3 select-none">
        {/* Left: Gradient Home mark + clean filename + tinted page pill */}
        <div className="relative z-10 flex items-center gap-2 min-w-0 max-w-[260px]">
          <button
            type="button"
            onClick={onCloseDoc}
            title="Back to Home"
            aria-label="Back to Home"
            className="h-8 w-8 rounded-full bg-gradient-to-br from-[#0A84FF] via-[#32ADE6] to-[#30D1C8] text-white flex items-center justify-center shrink-0 shadow-[0_3px_10px_-2px_rgba(0,122,255,0.45)] ring-1 ring-white/50 hover:brightness-105 transition-all"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            aria-label="Document filename"
            className="text-[13px] font-semibold text-[#1D1D1F] bg-transparent hover:bg-white/60 focus:bg-white rounded-lg px-2 py-1 truncate min-w-0 w-full border border-transparent focus:border-[#007AFF]/40 outline-none"
          />
          <span className="hidden lg:inline-flex shrink-0 rounded-full bg-[#007AFF]/12 border border-[#007AFF]/20 px-2 py-0.5 text-[10px] font-semibold text-[#0066D6] tabular-nums">
            {pageCount}p
          </span>
        </div>

        {/* Center: Translucent frosted tool dock with iOS System Blue active states */}
        <div className="relative z-10 flex items-center gap-2 overflow-x-auto py-0.5">
          <GlassButtonGroup
            aria-label="Editing tools"
            size="sm"
            material="tinted"
            className="bg-white/45 text-[#1D1D1F] border border-white/70 backdrop-blur-xl"
          >
            <GlassButtonGroupItem
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              disabled={pastLen === 0}
              onClick={undo}
              className="!text-[#3A3A3C] hover:!text-[#007AFF]"
            >
              <Undo2 />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="Redo"
              title="Redo (Ctrl+Y)"
              disabled={futureLen === 0}
              onClick={redo}
              className="!text-[#3A3A3C] hover:!text-[#007AFF]"
            >
              <Redo2 />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator className="bg-black/10" />
            {toolItem('select', 'Select / Edit Text', <MousePointer2 />)}
            {toolItem('text', 'Add Text Box', <Type />)}
            <GlassButtonGroupItem
              aria-label="Insert Image"
              title="Insert Image"
              onClick={() => imageInputRef.current?.click()}
              className="!text-[#3A3A3C] hover:!text-[#007AFF]"
            >
              <ImagePlus />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="Shapes"
              title="Shapes"
              onClick={() => setShapesOpen((v) => !v)}
              className={isShapeActive ? '!bg-[#007AFF] !text-white' : '!text-[#3A3A3C] hover:!text-[#007AFF]'}
            >
              <span className="inline-flex items-center gap-0.5">
                {SHAPE_TOOLS.find((t) => t.tool === activeTool)?.icon ?? <Square className="w-3.5 h-3.5" />}
                <ChevronDown className="w-2.5 h-2.5" />
              </span>
            </GlassButtonGroupItem>
            {toolItem('draw', 'Draw / Signature', <PenTool />)}
            {toolItem('highlight', 'Highlight Annotation', <Highlighter />, '!bg-[#FF9500]')}
            {toolItem('note', 'Sticky Note Annotation', <StickyNote />, '!bg-[#FF9500]')}
            {toolItem('whiteout', 'Whiteout / True Redact', <Eraser />, '!bg-[#FF3B30]')}
            {toolItem('link', 'Add / Edit Link', <Link2 />, '!bg-[#0099CC]')}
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
              <div className="fixed top-[66px] left-1/2 -translate-x-1/2 z-50 frost-glass-strong ios-sheen rounded-2xl p-1.5 min-w-[156px]">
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
                        ? 'bg-[#007AFF] text-white'
                        : 'text-[#1D1D1F] hover:bg-white/70'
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

        {/* Right: Minimal zoom stepper + Preview pill + iOS Blue Export droplet */}
        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          <div className="hidden md:inline-flex items-center h-8 rounded-full bg-white/45 border border-white/70 backdrop-blur-xl px-1">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom(zoom - 0.15)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[#3A3A3C] hover:bg-white hover:text-[#007AFF] transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onFitWidth}
              title="Fit width"
              className="px-1.5 text-[11.5px] font-semibold text-[#1D1D1F] tabular-nums min-w-[44px]"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom(zoom + 0.15)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[#3A3A3C] hover:bg-white hover:text-[#007AFF] transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            aria-pressed={previewMode}
            className={`h-8 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-all ${
              previewMode
                ? 'bg-[#34C759] text-white shadow-[0_4px_12px_-2px_rgba(52,199,89,0.45)]'
                : 'frost-pill text-[#1D1D1F]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{previewMode ? 'Edit' : 'Preview'}</span>
          </button>

          <GlassActionButton
            material="tinted"
            size="sm"
            className="bg-[#007AFF] text-white shadow-[0_4px_14px_-2px_rgba(0,122,255,0.45)]"
            pendingLabel="Exporting"
            successLabel="Exported"
            errorLabel="Retry"
            resetAfter={2000}
            onAction={onExport}
          >
            Export
          </GlassActionButton>
        </div>
      </header>
    </div>
  );
};

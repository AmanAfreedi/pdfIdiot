import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Circle,
  Download,
  Eraser,
  Eye,
  FileText,
  FolderOpen,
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
import type { ActiveTool } from '../types/pdf';
import { useEditorStore } from '../store/editorStore';

interface TopBarProps {
  exporting: boolean;
  onExport: () => void;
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
  exporting,
  onExport,
  onUploadImage,
  onFitWidth,
  onCloseDoc,
}) => {
  const filename = useEditorStore((s) => s.filename);
  const setFilename = useEditorStore((s) => s.setFilename);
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

  const toolBtn = (tool: ActiveTool, label: string, icon: React.ReactNode) => {
    const active = activeTool === tool;
    return (
      <button
        key={tool}
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        onClick={() => setTool(tool)}
        className={`h-8 w-8 rounded-full flex items-center justify-center transition-all duration-200 ${
          active
            ? 'bg-[#0071E3] text-white shadow-[0_4px_12px_-2px_rgba(0,113,227,0.45)] scale-105'
            : 'text-[#334155] hover:bg-white/75 hover:text-[#0F172A]'
        }`}
      >
        {icon}
      </button>
    );
  };

  return (
    <div className="px-2 pt-2 pb-1.5 shrink-0 z-30">
      <header className="h-[52px] liquid-glass-strong rounded-2xl px-3 flex items-center justify-between gap-2 select-none">
      {/* Left: Brand + Filename */}
      <div className="flex items-center gap-2 min-w-0 max-w-[260px]">
        <button
          type="button"
          onClick={onCloseDoc}
          title="Open another PDF"
          className="h-8 w-8 rounded-lg bg-[#1E293B] text-white flex items-center justify-center shrink-0 hover:bg-[#0F172A] transition-colors"
        >
          <FileText className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          aria-label="Document filename"
          className="text-sm font-medium text-[#0F172A] bg-transparent hover:bg-[#F1F5F9] focus:bg-white rounded px-1.5 py-1 truncate min-w-0 w-full border border-transparent focus:border-[#CBD5E1]"
        />
        <button
          type="button"
          onClick={onCloseDoc}
          title="Open different file"
          className="h-7 w-7 rounded-md text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] flex items-center justify-center shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center: Undo/Redo + Tools */}
      <div className="flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          disabled={pastLen === 0}
          onClick={undo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={futureLen === 0}
          onClick={redo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-[#E4E5E7] mx-1" />

        {toolBtn('select', 'Select / Edit Text', <MousePointer2 className="w-4 h-4" />)}
        {toolBtn('text', 'Add Text Box', <Type className="w-4 h-4" />)}

        <button
          type="button"
          title="Insert Image"
          aria-label="Insert Image"
          onClick={() => imageInputRef.current?.click()}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        >
          <ImagePlus className="w-4 h-4" />
        </button>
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

        {/* Shapes dropdown */}
        <div className="relative">
          <button
            type="button"
            title="Shapes"
            aria-label="Shapes"
            onClick={() => setShapesOpen((v) => !v)}
            className={`h-8 px-2 rounded-lg flex items-center gap-1 transition-colors ${
              isShapeActive
                ? 'bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#2563EB]/30'
                : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            {SHAPE_TOOLS.find((t) => t.tool === activeTool)?.icon ?? <Square className="w-4 h-4" />}
            <ChevronDown className="w-3 h-3" />
          </button>
          {shapesOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShapesOpen(false)} />
              <div className="absolute top-10 left-0 z-50 bg-white border border-[#E4E5E7] rounded-xl shadow-lg p-1 min-w-[140px]">
                {SHAPE_TOOLS.map((st) => (
                  <button
                    key={st.tool}
                    type="button"
                    onClick={() => {
                      setTool(st.tool);
                      setShapesOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                      activeTool === st.tool
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'text-[#1E293B] hover:bg-[#F1F5F9]'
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

        {toolBtn('draw', 'Draw / Signature', <PenTool className="w-4 h-4" />)}
        {toolBtn('highlight', 'Highlight Annotation', <Highlighter className="w-4 h-4" />)}
        {toolBtn('note', 'Sticky Note Annotation', <StickyNote className="w-4 h-4" />)}
        {toolBtn('whiteout', 'Whiteout / True Redact', <Eraser className="w-4 h-4" />)}
        {toolBtn('link', 'Add / Edit Link', <Link2 className="w-4 h-4" />)}
        {toolBtn('pan', 'Pan (or hold Space)', <Hand className="w-4 h-4" />)}
      </div>

      {/* Right: Zoom + Preview Final + Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden md:flex items-center bg-[#F1F5F9] rounded-lg px-1 h-8">
          <button
            type="button"
            title="Zoom out"
            onClick={() => setZoom(zoom - 0.15)}
            className="h-6 w-6 rounded flex items-center justify-center text-[#475569] hover:text-[#0F172A]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitWidth}
            title="Click to fit width"
            className="px-1.5 text-xs font-medium text-[#1E293B] tabular-nums min-w-[46px]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            title="Zoom in"
            onClick={() => setZoom(zoom + 0.15)}
            className="h-6 w-6 rounded flex items-center justify-center text-[#475569] hover:text-[#0F172A]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPreviewMode(!previewMode)}
          aria-pressed={previewMode}
          className={`h-8 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
            previewMode
              ? 'bg-[#0F172A] text-white shadow-sm'
              : 'liquid-glass-pill text-[#0F172A]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{previewMode ? 'Back to Edit' : 'Preview Final'}</span>
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={onExport}
          className="liquid-btn-primary h-8 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{exporting ? 'Exporting...' : 'Export PDF'}</span>
        </button>
      </div>
      </header>
    </div>
  );
};

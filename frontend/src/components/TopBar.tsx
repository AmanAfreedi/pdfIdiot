import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Circle,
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
import {
  GlassActionButton,
  GlassButton,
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

  const toolItem = (tool: ActiveTool, label: string, icon: React.ReactNode) => {
    const active = activeTool === tool;
    return (
      <GlassButtonGroupItem
        key={tool}
        aria-label={label}
        aria-pressed={active}
        title={label}
        onClick={() => setTool(tool)}
        className={active ? '!bg-[#161513] !text-[#F4F1EA]' : ''}
      >
        {icon}
      </GlassButtonGroupItem>
    );
  };

  return (
    <header className="h-[58px] px-3 flex items-center justify-between gap-2 shrink-0 select-none z-30">
      {/* Left: Brand + Filename */}
      <div className="flex items-center gap-2 min-w-0 max-w-[250px]">
        <button
          type="button"
          onClick={onCloseDoc}
          title="Back to Home"
          className="h-9 w-9 rounded-full bg-[#161513] text-[#F4F1EA] flex items-center justify-center shrink-0 hover:bg-[#2C2A26] transition-colors shadow-xs"
        >
          <FileText className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          aria-label="Document filename"
          className="text-sm font-medium text-[#161513] bg-transparent hover:bg-white/60 focus:bg-white rounded-lg px-2 py-1 truncate min-w-0 w-full border border-transparent focus:border-[#9C6B30]/40"
        />
        <button
          type="button"
          onClick={onCloseDoc}
          title="Open another PDF"
          className="h-8 w-8 rounded-full text-[#666057] hover:bg-white/70 hover:text-[#161513] flex items-center justify-center shrink-0"
        >
          <FolderOpen className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Single unified WebGL2 GlassButtonGroup toolbar */}
      <div className="flex items-center gap-2 overflow-x-auto py-1">
        <GlassButtonGroup aria-label="Editing tools" size="sm">
          <GlassButtonGroupItem
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={pastLen === 0}
            onClick={undo}
          >
            <Undo2 />
          </GlassButtonGroupItem>
          <GlassButtonGroupItem
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={futureLen === 0}
            onClick={redo}
          >
            <Redo2 />
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          {toolItem('select', 'Select / Edit Text', <MousePointer2 />)}
          {toolItem('text', 'Add Text Box', <Type />)}
          <GlassButtonGroupItem
            aria-label="Insert Image"
            title="Insert Image"
            onClick={() => imageInputRef.current?.click()}
          >
            <ImagePlus />
          </GlassButtonGroupItem>

          <div className="relative flex items-center">
            <GlassButtonGroupItem
              aria-label="Shapes"
              title="Shapes"
              onClick={() => setShapesOpen((v) => !v)}
              className={isShapeActive ? '!bg-[#161513] !text-[#F4F1EA]' : ''}
            >
              <span className="inline-flex items-center gap-0.5">
                {SHAPE_TOOLS.find((t) => t.tool === activeTool)?.icon ?? <Square className="w-3.5 h-3.5" />}
                <ChevronDown className="w-2.5 h-2.5" />
              </span>
            </GlassButtonGroupItem>
          </div>

          {toolItem('draw', 'Draw / Signature', <PenTool />)}
          {toolItem('highlight', 'Highlight Annotation', <Highlighter />)}
          {toolItem('note', 'Sticky Note Annotation', <StickyNote />)}
          {toolItem('whiteout', 'Whiteout / True Redact', <Eraser />)}
          {toolItem('link', 'Add / Edit Link', <Link2 />)}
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
            <div className="fixed top-[58px] left-1/2 -translate-x-1/2 z-50 bg-[#FBF9F5] border border-[#161513]/10 rounded-2xl shadow-xl p-1.5 min-w-[156px]">
              {SHAPE_TOOLS.map((st) => (
                <button
                  key={st.tool}
                  type="button"
                  onClick={() => {
                    setTool(st.tool);
                    setShapesOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    activeTool === st.tool
                      ? 'bg-[#161513] text-[#F4F1EA]'
                      : 'text-[#161513] hover:bg-[#161513]/[0.06]'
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

      {/* Right: Zoom + Preview Final + Droplet Export PDF */}
      <div className="flex items-center gap-2 shrink-0">
        <GlassButtonGroup aria-label="Zoom controls" size="sm" className="hidden md:inline-flex">
          <GlassButtonGroupItem aria-label="Zoom out" onClick={() => setZoom(zoom - 0.15)}>
            <ZoomOut />
          </GlassButtonGroupItem>
          <GlassButtonGroupItem aria-label="Fit width" onClick={onFitWidth}>
            <span className="text-xs font-semibold tabular-nums px-1">{Math.round(zoom * 100)}%</span>
          </GlassButtonGroupItem>
          <GlassButtonGroupItem aria-label="Zoom in" onClick={() => setZoom(zoom + 0.15)}>
            <ZoomIn />
          </GlassButtonGroupItem>
        </GlassButtonGroup>

        <GlassButton
          size="sm"
          material={previewMode ? 'tinted' : 'clear'}
          icon={<Eye />}
          iconPosition="start"
          onClick={() => setPreviewMode(!previewMode)}
          className={previewMode ? 'bg-[#1B4332] text-[#F4F1EA]' : ''}
        >
          {previewMode ? 'Edit' : 'Preview'}
        </GlassButton>

        <GlassActionButton
          material="tinted"
          size="sm"
          className="bg-[#161513] text-[#F4F1EA]"
          pendingLabel="Exporting"
          successLabel="Exported"
          errorLabel="Retry"
          resetAfter={2000}
          onAction={onExport}
        >
          Export PDF
        </GlassActionButton>
      </div>
    </header>
  );
};

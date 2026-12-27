import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FilePlus,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useEditorStore } from '../store/editorStore';

interface PageSidebarProps {
  onAppendPdf: (file: File) => void;
  onJumpToPage: (pageUid: string) => void;
}

export const PageSidebar: React.FC<PageSidebarProps> = ({ onAppendPdf, onJumpToPage }) => {
  const sessionId = useEditorStore((s) => s.sessionId);
  const pages = useEditorStore((s) => s.pages);
  const activePageUid = useEditorStore((s) => s.activePageUid);
  const reorderPages = useEditorStore((s) => s.reorderPages);
  const rotatePage = useEditorStore((s) => s.rotatePage);
  const duplicatePage = useEditorStore((s) => s.duplicatePage);
  const deletePage = useEditorStore((s) => s.deletePage);
  const insertBlankPage = useEditorStore((s) => s.insertBlankPage);

  const [collapsed, setCollapsed] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const appendRef = useRef<HTMLInputElement>(null);

  if (collapsed) {
    return (
      <aside className="w-10 frost-glass rounded-2xl flex flex-col items-center py-2 shrink-0">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Pages"
          className="w-7 h-7 rounded-full text-[#424245] hover:bg-black/[0.06] flex items-center justify-center transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="w-[184px] frost-glass rounded-2xl flex flex-col shrink-0 select-none overflow-hidden">
      <div className="h-9 px-3 border-b border-black/[0.06] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
          Pages ({pages.length})
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Pages"
          className="w-6 h-6 rounded-full text-[#6E6E73] hover:bg-black/[0.06] flex items-center justify-center"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {pages.map((p, idx) => {
          const isActive = p.page_uid === activePageUid;
          const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
          return (
            <div
              key={p.page_uid}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIdx(idx);
              }}
              onDragLeave={() => setOverIdx(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  reorderPages(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onClick={() => onJumpToPage(p.page_uid)}
              className={`group relative rounded-xl p-1.5 cursor-pointer transition-all border ${
                isActive
                  ? 'border-[#007AFF] bg-white/80 shadow-[0_4px_14px_-4px_rgba(0,122,255,0.28)] ring-2 ring-[#007AFF]/18'
                  : 'border-transparent hover:bg-white/55'
              } ${isOver ? 'ring-2 ring-[#007AFF]' : ''}`}
            >
              <div className="aspect-[3/4] bg-white rounded-lg border border-black/[0.06] overflow-hidden flex items-center justify-center">
                {p.is_blank || !sessionId ? (
                  <span className="text-[10px] text-[#86868B]">Blank</span>
                ) : (
                  <img
                    src={apiClient.pageThumbnailUrl(sessionId, p.source_doc_id, p.source_page_index, 48)}
                    alt={`Page ${idx + 1}`}
                    draggable={false}
                    style={{ transform: `rotate(${p.rotation_delta}deg)` }}
                    className="max-w-full max-h-full object-contain transition-transform"
                  />
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between px-0.5">
                <span className={`text-[11px] font-semibold tabular-nums ${isActive ? 'text-[#007AFF]' : 'text-[#636366]'}`}>
                  {idx + 1}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    title="Rotate 90°"
                    onClick={(e) => {
                      e.stopPropagation();
                      rotatePage(p.page_uid, 90);
                    }}
                    className="p-1 rounded hover:bg-black/[0.08] text-[#424245]"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate page"
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicatePage(p.page_uid);
                    }}
                    className="p-1 rounded hover:bg-black/[0.08] text-[#424245]"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      title="Delete page"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePage(p.page_uid);
                      }}
                      className="p-1 rounded hover:bg-[#D70015]/10 text-[#D70015]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-2 border-t border-black/[0.06] space-y-1.5">
        <button
          type="button"
          onClick={() => insertBlankPage()}
          className="w-full h-8 rounded-full frost-pill text-xs font-medium text-[#1D1D1F] flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5 text-[#007AFF]" />
          Blank Page
        </button>
        <button
          type="button"
          onClick={() => appendRef.current?.click()}
          className="w-full h-8 rounded-full frost-pill text-xs font-medium text-[#0066D6] flex items-center justify-center gap-1.5"
        >
          <FilePlus className="w-3.5 h-3.5 text-[#007AFF]" />
          Append PDF
        </button>
        <input
          ref={appendRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onAppendPdf(file);
            e.target.value = '';
          }}
        />
      </div>
    </aside>
  );
};

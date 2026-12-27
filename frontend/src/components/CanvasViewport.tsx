import React, { useEffect, useRef } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import type { BBox } from '../types/pdf';
import { PageStage } from './PageStage';

interface CanvasViewportProps {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  previewUrls: Record<number, string>;
  onReplaceImageRequest: (pageUid: string, imageId: string, xref: number, bbox: BBox) => void;
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  scrollRef,
  previewUrls,
  onReplaceImageRequest,
}) => {
  const pages = useEditorStore((s) => s.pages);
  const originalPagesByUid = useEditorStore((s) => s.originalPagesByUid);
  const activeTool = useEditorStore((s) => s.activeTool);
  const zoom = useEditorStore((s) => s.zoom);
  const previewMode = useEditorStore((s) => s.previewMode);
  const isSigned = useEditorStore((s) => s.isSigned);
  const isRestricted = useEditorStore((s) => s.isRestricted);
  const docWarnings = useEditorStore((s) => s.docWarnings);
  const setActivePageUid = useEditorStore((s) => s.setActivePageUid);

  const pageEls = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visible[0];
        const uid = top?.target.getAttribute('data-page-uid');
        if (uid) setActivePageUid(uid);
      },
      { root, threshold: [0.35, 0.6] },
    );
    Object.values(pageEls.current).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [pages, scrollRef, setActivePageUid]);

  const scannedCount = docWarnings.filter((w) => w.code === 'scanned_page').length;

  return (
    <div ref={scrollRef} className="flex-1 overflow-auto rounded-2xl p-6 relative">
      {(isSigned || isRestricted || scannedCount > 0) && (
        <div className="max-w-[780px] mx-auto mb-4 space-y-2">
          {isSigned && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/18 border border-amber-400/35 backdrop-blur-md px-3 py-2 text-xs text-amber-100">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              This PDF contains a digital signature. Exporting edits will invalidate the existing signature.
            </div>
          )}
          {isRestricted && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/18 border border-amber-400/35 backdrop-blur-md px-3 py-2 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              This PDF has editing restrictions. Exporting creates an unrestricted copy.
            </div>
          )}
          {scannedCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 backdrop-blur-md px-3 py-2 text-xs text-emerald-100">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {scannedCount} page(s) look like scanned images without selectable text (OCR is not included in V1).
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col items-center gap-8 pb-16">
        {pages.map((pspec, idx) => (
          <div
            key={pspec.page_uid}
            id={`page-${pspec.page_uid}`}
            data-page-uid={pspec.page_uid}
            ref={(el) => {
              pageEls.current[pspec.page_uid] = el;
            }}
          >
            <PageStage
              pageSpec={pspec}
              pageIndex={idx}
              pageDesc={originalPagesByUid[pspec.page_uid]}
              activeTool={activeTool}
              zoom={zoom}
              previewMode={previewMode}
              previewUrl={previewUrls[idx] ?? null}
              onReplaceImageRequest={onReplaceImageRequest}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

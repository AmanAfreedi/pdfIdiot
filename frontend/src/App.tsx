import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, FileStack, SlidersHorizontal, X } from 'lucide-react';
import { apiClient } from './api/client';
import { CanvasViewport } from './components/CanvasViewport';
import { EmptyState } from './components/EmptyState';
import { Inspector } from './components/Inspector';
import { PageSidebar } from './components/PageSidebar';
import { TopBar } from './components/TopBar';
import { UnlockDialog } from './components/UnlockDialog';
import { useEditorStore } from './store/editorStore';
import type { BBox, DocumentModel } from './types/pdf';
import { loadDocumentFonts } from './utils/fonts';

export function App() {
  const sessionId = useEditorStore((s) => s.sessionId);
  const locked = useEditorStore((s) => s.locked);
  const filename = useEditorStore((s) => s.filename);
  const pages = useEditorStore((s) => s.pages);
  const activePageUid = useEditorStore((s) => s.activePageUid);
  const previewMode = useEditorStore((s) => s.previewMode);

  const initDocument = useEditorStore((s) => s.initDocument);
  const setLockedSession = useEditorStore((s) => s.setLockedSession);
  const setLoadedFonts = useEditorStore((s) => s.setLoadedFonts);
  const registerAssetUrl = useEditorStore((s) => s.registerAssetUrl);
  const setRuntimeWarnings = useEditorStore((s) => s.setRuntimeWarnings);
  const resetSession = useEditorStore((s) => s.resetSession);
  const addImage = useEditorStore((s) => s.addImage);
  const ensureImageEdit = useEditorStore((s) => s.ensureImageEdit);
  const updateImageEdit = useEditorStore((s) => s.updateImageEdit);
  const appendPages = useEditorStore((s) => s.appendPages);
  const setZoom = useEditorStore((s) => s.setZoom);

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'warn' | 'error'; text: string } | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [mobilePanel, setMobilePanel] = useState<'none' | 'pages' | 'inspector'>('none');

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((kind: 'success' | 'warn' | 'error', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4500);
  }, []);

  const hydrateDoc = useCallback(
    async (doc: DocumentModel) => {
      if (doc.locked) {
        setLockedSession(doc.session_id, doc.filename);
        return;
      }
      initDocument(doc);
      if (window.innerWidth < 768 && doc.pages[0]) {
        const availPx = Math.max(240, window.innerWidth - 36);
        const basePx = doc.pages[0].width_pt * (96 / 72);
        setZoom(Math.min(1.0, Math.max(0.4, availPx / basePx)));
      }
      const loaded = await loadDocumentFonts(doc.session_id, doc.fonts);
      setLoadedFonts(loaded);
    },
    [initDocument, setLockedSession, setLoadedFonts, setZoom],
  );

  const handleUploadFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const doc = await apiClient.uploadPdf(file);
      await hydrateDoc(doc);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to open PDF.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBlank = async () => {
    setLoading(true);
    setError(null);
    try {
      const doc = await apiClient.createBlank();
      await hydrateDoc(doc);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create blank PDF.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setLoading(true);
    setError(null);
    try {
      const doc = await apiClient.createSample();
      await hydrateDoc(doc);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load sample PDF.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (password: string) => {
    if (!sessionId) return;
    setLoading(true);
    setUnlockError(null);
    try {
      const doc = await apiClient.unlockSession(sessionId, password);
      await hydrateDoc(doc);
    } catch (e) {
      setUnlockError(e instanceof Error ? e.message : 'Incorrect password.');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseDoc = async () => {
    if (sessionId) {
      await apiClient.deleteSession(sessionId).catch(() => {});
    }
    Object.values(previewUrls).forEach((u) => URL.revokeObjectURL(u));
    setPreviewUrls({});
    setError(null);
    setUnlockError(null);
    resetSession();
  };

  const handleUploadImage = async (file: File) => {
    if (!sessionId || !activePageUid) return;
    try {
      const res = await apiClient.uploadAsset(sessionId, file);
      const url = apiClient.assetUrl(sessionId, res.asset_id);
      registerAssetUrl(res.asset_id, url);
      const page = pages.find((p) => p.page_uid === activePageUid);
      const maxW = Math.min(220, (page?.width_pt ?? 612) * 0.5);
      const ratio = res.height / Math.max(1, res.width);
      const w = maxW;
      const h = Math.max(24, w * ratio);
      addImage({
        id: `img_${Math.random().toString(36).slice(2, 10)}`,
        page_uid: activePageUid,
        asset_id: res.asset_id,
        target_bbox: [72, 72, 72 + w, 72 + h],
        opacity: 1,
        rotation: 0,
      });
      showToast('success', 'Image inserted onto active page.');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Image upload failed.');
    }
  };

  const handleReplaceImageFile = async (
    pageUid: string,
    imageId: string,
    xref: number,
    bbox: BBox,
    file: File,
  ) => {
    if (!sessionId) return;
    try {
      const res = await apiClient.uploadAsset(sessionId, file);
      registerAssetUrl(res.asset_id, apiClient.assetUrl(sessionId, res.asset_id));
      ensureImageEdit(pageUid, imageId, xref, bbox);
      updateImageEdit(imageId, { replacement_asset_id: res.asset_id });
      showToast('success', 'Image replaced.');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Replace failed.');
    }
  };

  const handleAppendPdf = async (file: File) => {
    if (!sessionId) return;
    try {
      const res = await apiClient.appendPdf(sessionId, file);
      appendPages(res.pages, res.fonts, res.warnings);
      const loaded = await loadDocumentFonts(sessionId, res.fonts);
      setLoadedFonts(loaded);
      showToast('success', `Appended ${res.pages.length} page(s).`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Append failed.');
    }
  };

  const handleExport = async () => {
    if (!sessionId) return;
    setExporting(true);
    try {
      const manifest = useEditorStore.getState().buildManifest();
      const { blob, warnings } = await apiClient.exportPdf(sessionId, manifest, filename);
      setRuntimeWarnings(warnings);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (warnings.length > 0) {
        showToast('warn', `Exported with ${warnings.length} notice(s) — check Inspector.`);
      } else {
        showToast('success', 'PDF exported successfully.');
      }
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleFitWidth = useCallback(() => {
    const container = scrollRef.current;
    const active = pages.find((p) => p.page_uid === activePageUid) ?? pages[0];
    if (!container || !active) return;
    const availPx = Math.max(240, container.clientWidth - 72);
    const basePx = active.width_pt * (96 / 72);
    setZoom(Math.min(2.0, Math.max(0.45, availPx / basePx)));
  }, [pages, activePageUid, setZoom]);

  const handleJumpToPage = (pageUid: string) => {
    const el = document.getElementById(`page-${pageUid}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Fetch real PyMuPDF final preview PNGs when Preview Final mode is enabled
  useEffect(() => {
    if (!previewMode || !sessionId || locked) return;
    let cancelled = false;
    const fetchPreviews = async () => {
      const manifest = useEditorStore.getState().buildManifest();
      const next: Record<number, string> = {};
      const collectedWarnings = [];
      for (let i = 0; i < manifest.pages.length; i++) {
        try {
          const { blobUrl, warnings } = await apiClient.previewPage(sessionId, i, manifest, 120);
          if (cancelled) {
            URL.revokeObjectURL(blobUrl);
            return;
          }
          next[i] = blobUrl;
          collectedWarnings.push(...warnings);
        } catch {
          // leave missing preview blank
        }
      }
      if (!cancelled) {
        setPreviewUrls((prev) => {
          Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
          return next;
        });
        setRuntimeWarnings(collectedWarnings);
      }
    };
    fetchPreviews();
    return () => {
      cancelled = true;
    };
  }, [previewMode, sessionId, locked, setRuntimeWarnings]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !isInput) {
        e.preventDefault();
        useEditorStore.getState().undo();
        return;
      }
      if (((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) && !isInput) {
        e.preventDefault();
        useEditorStore.getState().redo();
        return;
      }
      if (e.key === 'Escape') {
        useEditorStore.getState().setEditingTextId(null);
        useEditorStore.getState().selectObject(null);
        return;
      }

      if (isInput) return;

      const s = useEditorStore.getState();
      const sel = s.selectedRef;
      if (!sel) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (sel.kind === 'text_edit') {
          const orig = s.originalPagesByUid[sel.page_uid]?.text_runs.find((r) => r.id === sel.id);
          if (orig) s.deleteTextRun(sel.page_uid, orig);
        } else if (sel.kind === 'text_add') s.deleteTextAddition(sel.id);
        else if (sel.kind === 'image_edit') s.updateImageEdit(sel.id, { deleted: true });
        else if (sel.kind === 'image_add') s.deleteImageAddition(sel.id);
        else if (sel.kind === 'shape') s.deleteShape(sel.id);
        else if (sel.kind === 'freehand') s.deleteFreehand(sel.id);
        else if (sel.kind === 'annotation') s.deleteAnnotation(sel.id);
        else if (sel.kind === 'link') s.deleteLink(sel.id);
        return;
      }

      // Arrow-key nudging
      const step = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      if (e.key === 'ArrowRight') dx = step;
      if (e.key === 'ArrowUp') dy = -step;
      if (e.key === 'ArrowDown') dy = step;
      if (dx !== 0 || dy !== 0) {
        e.preventDefault();
        const shiftBox = (b: BBox): BBox => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
        if (sel.kind === 'text_edit') {
          const te = s.textEdits[sel.id];
          if (te) s.updateTextEdit(sel.id, { target_bbox: shiftBox(te.target_bbox) });
        } else if (sel.kind === 'text_add') {
          const ta = s.textAdditions.find((t) => t.id === sel.id);
          if (ta) s.updateTextAddition(sel.id, { target_bbox: shiftBox(ta.target_bbox) });
        } else if (sel.kind === 'image_edit') {
          const ie = s.imageEdits[sel.id];
          if (ie) s.updateImageEdit(sel.id, { target_bbox: shiftBox(ie.target_bbox) });
        } else if (sel.kind === 'image_add') {
          const ia = s.imageAdditions.find((i) => i.id === sel.id);
          if (ia) s.updateImageAddition(sel.id, { target_bbox: shiftBox(ia.target_bbox) });
        } else if (sel.kind === 'shape') {
          const sh = s.shapes.find((x) => x.id === sel.id);
          if (sh?.bbox) s.updateShape(sel.id, { bbox: shiftBox(sh.bbox) });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!sessionId) {
    return (
      <EmptyState
        loading={loading}
        error={error}
        onUploadFile={handleUploadFile}
        onCreateBlank={handleCreateBlank}
        onLoadSample={handleLoadSample}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col editor-desk overflow-hidden relative">
      <TopBar
        exporting={exporting}
        onExport={handleExport}
        onUploadImage={handleUploadImage}
        onFitWidth={handleFitWidth}
        onCloseDoc={handleCloseDoc}
      />

      <div className="flex-1 flex min-h-0 px-2 pb-2 gap-2 relative">
        {/* Desktop docked sidebars */}
        <div className="hidden md:flex min-h-0">
          <PageSidebar onAppendPdf={handleAppendPdf} onJumpToPage={handleJumpToPage} />
        </div>

        <CanvasViewport
          scrollRef={scrollRef}
          previewUrls={previewUrls}
          onReplaceImageRequest={(pageUid, imageId, xref, bbox) => {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = 'image/png,image/jpeg,image/webp';
            inp.onchange = () => {
              const f = inp.files?.[0];
              if (f) handleReplaceImageFile(pageUid, imageId, xref, bbox, f);
            };
            inp.click();
          }}
        />

        <div className="hidden md:flex min-h-0">
          <Inspector onReplaceImageFile={handleReplaceImageFile} />
        </div>

        {/* Mobile slide-over drawers */}
        {mobilePanel !== 'none' && (
          <>
            <div
              className="md:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-xs"
              onClick={() => setMobilePanel('none')}
            />
            {mobilePanel === 'pages' && (
              <div className="md:hidden fixed inset-y-2 left-2 z-50 flex">
                <PageSidebar
                  onAppendPdf={handleAppendPdf}
                  onJumpToPage={(uid) => {
                    handleJumpToPage(uid);
                    setMobilePanel('none');
                  }}
                />
              </div>
            )}
            {mobilePanel === 'inspector' && (
              <div className="md:hidden fixed inset-y-2 right-2 z-50 flex max-w-[90vw]">
                <Inspector onReplaceImageFile={handleReplaceImageFile} />
              </div>
            )}
          </>
        )}

        {/* Mobile floating panel toggle pills */}
        <div className="md:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'pages' ? 'none' : 'pages'))}
            className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 frost-text-shadow ${
              mobilePanel === 'pages' ? 'ios-blue-pill' : 'frost-pill text-white'
            }`}
          >
            <FileStack className="w-3.5 h-3.5" />
            Pages
          </button>
          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'inspector' ? 'none' : 'inspector'))}
            className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 frost-text-shadow ${
              mobilePanel === 'inspector' ? 'ios-blue-pill' : 'frost-pill text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Inspector
          </button>
        </div>
      </div>

      {locked && (
        <UnlockDialog
          filename={filename}
          loading={loading}
          error={unlockError}
          onUnlock={handleUnlock}
          onCancel={handleCloseDoc}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-full frost-glass-strong ios-sheen px-4 py-2 text-xs font-medium flex items-center gap-2 frost-text-shadow ${
            toast.kind === 'success'
              ? 'text-[#30D158]'
              : toast.kind === 'warn'
                ? 'text-[#FFD60A]'
                : 'text-[#FF6961]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-1 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

import { create } from 'zustand';
import type {
  ActiveTool,
  AnnotationEdit,
  DocumentMetadata,
  DocumentModel,
  EditManifest,
  FontDescriptor,
  FormUpdate,
  FreehandItem,
  ImageAddition,
  ImageEdit,
  LinkEdit,
  PageDescriptor,
  PageSpec,
  SelectedRef,
  ShapeItem,
  TextAddition,
  TextEdit,
  TextRun,
  WarningItem,
} from '../types/pdf';

interface EditableSnapshot {
  pages: PageSpec[];
  metadata: DocumentMetadata;
  textEdits: Record<string, TextEdit>;
  textAdditions: TextAddition[];
  imageEdits: Record<string, ImageEdit>;
  imageAdditions: ImageAddition[];
  shapes: ShapeItem[];
  freehand: FreehandItem[];
  links: Record<string, LinkEdit>;
  formUpdates: Record<string, FormUpdate>;
  annotations: Record<string, AnnotationEdit>;
}

const MAX_HISTORY = 50;

function cloneSnapshot(s: EditableSnapshot): EditableSnapshot {
  return structuredClone(s);
}

function emptyEditable(): EditableSnapshot {
  return {
    pages: [],
    metadata: { title: '', author: '', subject: '', keywords: '' },
    textEdits: {},
    textAdditions: [],
    imageEdits: {},
    imageAdditions: [],
    shapes: [],
    freehand: [],
    links: {},
    formUpdates: {},
    annotations: {},
  };
}

function snapshotFromState(s: EditorState): EditableSnapshot {
  return cloneSnapshot({
    pages: s.pages,
    metadata: s.metadata,
    textEdits: s.textEdits,
    textAdditions: s.textAdditions,
    imageEdits: s.imageEdits,
    imageAdditions: s.imageAdditions,
    shapes: s.shapes,
    freehand: s.freehand,
    links: s.links,
    formUpdates: s.formUpdates,
    annotations: s.annotations,
  });
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface EditorState extends EditableSnapshot {
  sessionId: string | null;
  filename: string;
  locked: boolean;
  isSigned: boolean;
  isRestricted: boolean;
  docWarnings: WarningItem[];
  runtimeWarnings: WarningItem[];
  originalPagesByUid: Record<string, PageDescriptor>;
  fonts: Record<string, FontDescriptor>;
  loadedFontFamilies: Record<string, string>;
  assetUrls: Record<string, string>;

  activeTool: ActiveTool;
  activePageUid: string | null;
  selectedRef: SelectedRef | null;
  editingTextId: string | null;
  zoom: number;
  previewMode: boolean;

  past: EditableSnapshot[];
  future: EditableSnapshot[];

  initDocument: (doc: DocumentModel) => void;
  setLockedSession: (sessionId: string, filename: string) => void;
  setFilename: (filename: string) => void;
  setLoadedFonts: (loaded: Record<string, string>) => void;
  registerAssetUrl: (assetId: string, url: string) => void;
  setRuntimeWarnings: (warnings: WarningItem[]) => void;
  resetSession: () => void;

  setTool: (tool: ActiveTool) => void;
  setActivePageUid: (pageUid: string) => void;
  selectObject: (ref: SelectedRef | null) => void;
  setEditingTextId: (id: string | null) => void;
  setZoom: (zoom: number) => void;
  setPreviewMode: (enabled: boolean) => void;

  ensureTextEdit: (pageUid: string, run: TextRun) => TextEdit;
  updateTextEdit: (id: string, patch: Partial<TextEdit>, recordHistory?: boolean) => void;
  deleteTextRun: (pageUid: string, run: TextRun) => void;

  addTextBox: (item: TextAddition) => void;
  updateTextAddition: (id: string, patch: Partial<TextAddition>, recordHistory?: boolean) => void;
  deleteTextAddition: (id: string) => void;

  ensureImageEdit: (pageUid: string, id: string, xref: number, originalBBox: [number, number, number, number]) => ImageEdit;
  updateImageEdit: (id: string, patch: Partial<ImageEdit>, recordHistory?: boolean) => void;
  addImage: (item: ImageAddition) => void;
  updateImageAddition: (id: string, patch: Partial<ImageAddition>, recordHistory?: boolean) => void;
  deleteImageAddition: (id: string) => void;

  addShape: (item: ShapeItem) => void;
  updateShape: (id: string, patch: Partial<ShapeItem>, recordHistory?: boolean) => void;
  deleteShape: (id: string) => void;

  addFreehandStroke: (item: FreehandItem) => void;
  updateFreehand: (id: string, patch: Partial<FreehandItem>, recordHistory?: boolean) => void;
  deleteFreehand: (id: string) => void;

  upsertAnnotation: (item: AnnotationEdit, recordHistory?: boolean) => void;
  deleteAnnotation: (id: string) => void;

  upsertLink: (item: LinkEdit, recordHistory?: boolean) => void;
  deleteLink: (id: string) => void;

  upsertFormUpdate: (item: FormUpdate) => void;
  updateMetadata: (patch: Partial<DocumentMetadata>) => void;

  reorderPages: (fromIdx: number, toIdx: number) => void;
  rotatePage: (pageUid: string, deltaDeg: number) => void;
  duplicatePage: (pageUid: string) => void;
  deletePage: (pageUid: string) => void;
  insertBlankPage: (afterIdx?: number) => void;
  appendPages: (pages: PageDescriptor[], fonts: Record<string, FontDescriptor>, warnings: WarningItem[]) => void;

  pushHistorySnapshot: () => void;
  undo: () => void;
  redo: () => void;
  buildManifest: () => EditManifest;
}

export const useEditorStore = create<EditorState>((set, get) => {
  const withHistory = (s: EditorState): Pick<EditorState, 'past' | 'future'> => ({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), snapshotFromState(s)],
    future: [],
  });

  return {
    ...emptyEditable(),
    sessionId: null,
    filename: 'document.pdf',
    locked: false,
    isSigned: false,
    isRestricted: false,
    docWarnings: [],
    runtimeWarnings: [],
    originalPagesByUid: {},
    fonts: {},
    loadedFontFamilies: {},
    assetUrls: {},

    activeTool: 'select',
    activePageUid: null,
    selectedRef: null,
    editingTextId: null,
    zoom: 1,
    previewMode: false,

    past: [],
    future: [],

    initDocument: (doc) => {
      const originalPagesByUid: Record<string, PageDescriptor> = {};
      const pages: PageSpec[] = doc.pages.map((p) => {
        originalPagesByUid[p.page_uid] = p;
        return {
          page_uid: p.page_uid,
          source_doc_id: p.source_doc_id,
          source_page_index: p.source_page_index,
          rotation_delta: 0,
          is_blank: false,
          width_pt: p.width_pt,
          height_pt: p.height_pt,
        };
      });
      set({
        ...emptyEditable(),
        sessionId: doc.session_id,
        filename: doc.filename,
        locked: doc.locked,
        isSigned: doc.is_signed,
        isRestricted: doc.is_restricted,
        docWarnings: doc.warnings,
        runtimeWarnings: [],
        originalPagesByUid,
        pages,
        metadata: { ...doc.metadata },
        fonts: doc.fonts,
        loadedFontFamilies: {},
        assetUrls: {},
        activeTool: 'select',
        activePageUid: pages[0]?.page_uid ?? null,
        selectedRef: null,
        editingTextId: null,
        previewMode: false,
        past: [],
        future: [],
      });
    },

    setLockedSession: (sessionId, filename) => {
      set({ sessionId, filename, locked: true });
    },

    setFilename: (filename) => set({ filename }),
    setLoadedFonts: (loaded) =>
      set((s) => ({ loadedFontFamilies: { ...s.loadedFontFamilies, ...loaded } })),
    registerAssetUrl: (assetId, url) =>
      set((s) => ({ assetUrls: { ...s.assetUrls, [assetId]: url } })),
    setRuntimeWarnings: (runtimeWarnings) => set({ runtimeWarnings }),

    resetSession: () =>
      set({
        ...emptyEditable(),
        sessionId: null,
        filename: 'document.pdf',
        locked: false,
        isSigned: false,
        isRestricted: false,
        docWarnings: [],
        runtimeWarnings: [],
        originalPagesByUid: {},
        fonts: {},
        loadedFontFamilies: {},
        assetUrls: {},
        activeTool: 'select',
        activePageUid: null,
        selectedRef: null,
        editingTextId: null,
        previewMode: false,
        past: [],
        future: [],
      }),

    setTool: (activeTool) => set({ activeTool, editingTextId: null }),
    setActivePageUid: (activePageUid) => set({ activePageUid }),
    selectObject: (selectedRef) => set({ selectedRef }),
    setEditingTextId: (editingTextId) => set({ editingTextId }),
    setZoom: (zoom) => set({ zoom: Math.max(0.4, Math.min(3.0, Math.round(zoom * 100) / 100)) }),
    setPreviewMode: (previewMode) => set({ previewMode, editingTextId: null }),

    ensureTextEdit: (pageUid, run) => {
      const existing = get().textEdits[run.id];
      if (existing) return existing;
      const created: TextEdit = {
        id: run.id,
        page_uid: pageUid,
        original_bbox: [...run.bbox],
        target_bbox: [...run.bbox],
        original_text: run.text,
        new_text: run.text,
        is_multiline: run.is_multiline,
        font_id: run.font_id,
        fallback_family: null,
        font_size_pt: run.font_size_pt,
        color_hex: run.color_hex,
        opacity: 1,
        is_bold: run.is_bold,
        is_italic: run.is_italic,
        is_underline: false,
        align: run.align,
        line_height: run.line_height,
        letter_spacing: run.letter_spacing,
        deleted: false,
        bg_fill_hex: run.bg_fill_hex ?? null,
      };
      set((s) => ({
        textEdits: { ...s.textEdits, [run.id]: created },
      }));
      return created;
    },

    updateTextEdit: (id, patch, recordHistory = true) =>
      set((s) => {
        const cur = s.textEdits[id];
        if (!cur) return s;
        return {
          ...(recordHistory ? withHistory(s) : {}),
          textEdits: { ...s.textEdits, [id]: { ...cur, ...patch } },
        };
      }),

    deleteTextRun: (pageUid, run) =>
      set((s) => {
        const cur: TextEdit = s.textEdits[run.id] ?? {
          id: run.id,
          page_uid: pageUid,
          original_bbox: [...run.bbox],
          target_bbox: [...run.bbox],
          original_text: run.text,
          new_text: run.text,
          is_multiline: run.is_multiline,
          font_id: run.font_id,
          fallback_family: null,
          font_size_pt: run.font_size_pt,
          color_hex: run.color_hex,
          opacity: 1,
          is_bold: run.is_bold,
          is_italic: run.is_italic,
          is_underline: false,
          align: run.align,
          line_height: run.line_height,
          letter_spacing: run.letter_spacing,
          deleted: false,
          bg_fill_hex: null,
        };
        return {
          ...withHistory(s),
          textEdits: { ...s.textEdits, [run.id]: { ...cur, deleted: true } },
          selectedRef: null,
          editingTextId: null,
        };
      }),

    addTextBox: (item) =>
      set((s) => ({
        ...withHistory(s),
        textAdditions: [...s.textAdditions, item],
        selectedRef: { kind: 'text_add', id: item.id, page_uid: item.page_uid },
        editingTextId: item.id,
        activeTool: 'select',
      })),

    updateTextAddition: (id, patch, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        textAdditions: s.textAdditions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      })),

    deleteTextAddition: (id) =>
      set((s) => ({
        ...withHistory(s),
        textAdditions: s.textAdditions.filter((t) => t.id !== id),
        selectedRef: null,
        editingTextId: null,
      })),

    ensureImageEdit: (pageUid, id, xref, originalBBox) => {
      const existing = get().imageEdits[id];
      if (existing) return existing;
      const created: ImageEdit = {
        id,
        page_uid: pageUid,
        xref,
        original_bbox: [...originalBBox],
        target_bbox: [...originalBBox],
        replacement_asset_id: null,
        deleted: false,
        opacity: 1,
      };
      set((s) => ({ imageEdits: { ...s.imageEdits, [id]: created } }));
      return created;
    },

    updateImageEdit: (id, patch, recordHistory = true) =>
      set((s) => {
        const cur = s.imageEdits[id];
        if (!cur) return s;
        return {
          ...(recordHistory ? withHistory(s) : {}),
          imageEdits: { ...s.imageEdits, [id]: { ...cur, ...patch } },
        };
      }),

    addImage: (item) =>
      set((s) => ({
        ...withHistory(s),
        imageAdditions: [...s.imageAdditions, item],
        selectedRef: { kind: 'image_add', id: item.id, page_uid: item.page_uid },
        activeTool: 'select',
      })),

    updateImageAddition: (id, patch, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        imageAdditions: s.imageAdditions.map((img) => (img.id === id ? { ...img, ...patch } : img)),
      })),

    deleteImageAddition: (id) =>
      set((s) => ({
        ...withHistory(s),
        imageAdditions: s.imageAdditions.filter((img) => img.id !== id),
        selectedRef: null,
      })),

    addShape: (item) =>
      set((s) => ({
        ...withHistory(s),
        shapes: [...s.shapes, item],
        selectedRef: { kind: 'shape', id: item.id, page_uid: item.page_uid },
      })),

    updateShape: (id, patch, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        shapes: s.shapes.map((sh) => (sh.id === id ? { ...sh, ...patch } : sh)),
      })),

    deleteShape: (id) =>
      set((s) => ({
        ...withHistory(s),
        shapes: s.shapes.filter((sh) => sh.id !== id),
        selectedRef: null,
      })),

    addFreehandStroke: (item) =>
      set((s) => ({
        ...withHistory(s),
        freehand: [...s.freehand, item],
      })),

    updateFreehand: (id, patch, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        freehand: s.freehand.map((fh) => (fh.id === id ? { ...fh, ...patch } : fh)),
      })),

    deleteFreehand: (id) =>
      set((s) => ({
        ...withHistory(s),
        freehand: s.freehand.filter((fh) => fh.id !== id),
        selectedRef: null,
      })),

    upsertAnnotation: (item, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        annotations: { ...s.annotations, [item.id]: item },
      })),

    deleteAnnotation: (id) =>
      set((s) => {
        const existing = s.annotations[id];
        if (!existing) return s;
        const next = { ...s.annotations };
        if (existing.original_xref != null) {
          next[id] = { ...existing, deleted: true };
        } else {
          delete next[id];
        }
        return { ...withHistory(s), annotations: next, selectedRef: null };
      }),

    upsertLink: (item, recordHistory = true) =>
      set((s) => ({
        ...(recordHistory ? withHistory(s) : {}),
        links: { ...s.links, [item.id]: item },
      })),

    deleteLink: (id) =>
      set((s) => {
        const existing = s.links[id];
        if (!existing) return s;
        const next = { ...s.links };
        if (existing.original_rect != null) {
          next[id] = { ...existing, deleted: true };
        } else {
          delete next[id];
        }
        return { ...withHistory(s), links: next, selectedRef: null };
      }),

    upsertFormUpdate: (item) =>
      set((s) => ({
        ...withHistory(s),
        formUpdates: { ...s.formUpdates, [item.id]: item },
      })),

    updateMetadata: (patch) =>
      set((s) => ({
        ...withHistory(s),
        metadata: { ...s.metadata, ...patch },
      })),

    reorderPages: (fromIdx, toIdx) =>
      set((s) => {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= s.pages.length || toIdx >= s.pages.length) {
          return s;
        }
        const next = [...s.pages];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return { ...withHistory(s), pages: next };
      }),

    rotatePage: (pageUid, deltaDeg) =>
      set((s) => ({
        ...withHistory(s),
        pages: s.pages.map((p) =>
          p.page_uid === pageUid
            ? { ...p, rotation_delta: (((p.rotation_delta + deltaDeg) % 360) + 360) % 360 }
            : p,
        ),
      })),

    duplicatePage: (pageUid) =>
      set((s) => {
        const idx = s.pages.findIndex((p) => p.page_uid === pageUid);
        if (idx === -1) return s;
        const origSpec = s.pages[idx];
        const newUid = uid('dup');
        const dupSpec: PageSpec = { ...origSpec, page_uid: newUid };
        const origDesc = s.originalPagesByUid[pageUid];
        const remappedDesc: PageDescriptor | undefined = origDesc
          ? {
              ...origDesc,
              page_uid: newUid,
              text_runs: origDesc.text_runs.map((r, i) => ({ ...r, id: `${newUid}_t${i}` })),
              images: origDesc.images.map((im, i) => ({ ...im, id: `${newUid}_img${i}` })),
              links: origDesc.links.map((ln, i) => ({ ...ln, id: `${newUid}_lnk${i}` })),
              form_fields: origDesc.form_fields.map((fl, i) => ({ ...fl, id: `${newUid}_fld${i}` })),
              annotations: origDesc.annotations.map((an, i) => ({ ...an, id: `${newUid}_ann${i}` })),
            }
          : undefined;
        const nextMap = remappedDesc
          ? { ...s.originalPagesByUid, [newUid]: remappedDesc }
          : s.originalPagesByUid;
        const nextPages = [...s.pages];
        nextPages.splice(idx + 1, 0, dupSpec);
        return { ...withHistory(s), pages: nextPages, originalPagesByUid: nextMap, activePageUid: newUid };
      }),

    deletePage: (pageUid) =>
      set((s) => {
        if (s.pages.length <= 1) return s;
        const nextPages = s.pages.filter((p) => p.page_uid !== pageUid);
        return {
          ...withHistory(s),
          pages: nextPages,
          activePageUid: s.activePageUid === pageUid ? nextPages[0].page_uid : s.activePageUid,
          selectedRef: s.selectedRef?.page_uid === pageUid ? null : s.selectedRef,
        };
      }),

    insertBlankPage: (afterIdx) =>
      set((s) => {
        const newUid = uid('blank');
        const blankSpec: PageSpec = {
          page_uid: newUid,
          source_doc_id: 'blank',
          source_page_index: 0,
          rotation_delta: 0,
          is_blank: true,
          width_pt: 612,
          height_pt: 792,
        };
        const blankDesc: PageDescriptor = {
          page_uid: newUid,
          source_doc_id: 'blank',
          source_page_index: 0,
          width_pt: 612,
          height_pt: 792,
          rotation: 0,
          is_scanned_like: false,
          text_runs: [],
          images: [],
          links: [],
          form_fields: [],
          annotations: [],
        };
        const nextPages = [...s.pages];
        const insertAt = afterIdx !== undefined ? Math.min(nextPages.length, afterIdx + 1) : nextPages.length;
        nextPages.splice(insertAt, 0, blankSpec);
        return {
          ...withHistory(s),
          pages: nextPages,
          originalPagesByUid: { ...s.originalPagesByUid, [newUid]: blankDesc },
          activePageUid: newUid,
        };
      }),

    appendPages: (newPages, newFonts, newWarnings) =>
      set((s) => {
        const nextMap = { ...s.originalPagesByUid };
        const addedSpecs: PageSpec[] = newPages.map((p) => {
          nextMap[p.page_uid] = p;
          return {
            page_uid: p.page_uid,
            source_doc_id: p.source_doc_id,
            source_page_index: p.source_page_index,
            rotation_delta: 0,
            is_blank: false,
            width_pt: p.width_pt,
            height_pt: p.height_pt,
          };
        });
        return {
          ...withHistory(s),
          pages: [...s.pages, ...addedSpecs],
          originalPagesByUid: nextMap,
          fonts: { ...s.fonts, ...newFonts },
          docWarnings: [...s.docWarnings, ...newWarnings],
        };
      }),

    pushHistorySnapshot: () => set((s) => withHistory(s)),

    undo: () =>
      set((s) => {
        if (s.past.length === 0) return s;
        const previous = s.past[s.past.length - 1];
        const current = snapshotFromState(s);
        return {
          ...previous,
          past: s.past.slice(0, -1),
          future: [current, ...s.future].slice(0, MAX_HISTORY),
          editingTextId: null,
        };
      }),

    redo: () =>
      set((s) => {
        if (s.future.length === 0) return s;
        const next = s.future[0];
        const current = snapshotFromState(s);
        return {
          ...next,
          past: [...s.past, current].slice(-MAX_HISTORY),
          future: s.future.slice(1),
          editingTextId: null,
        };
      }),

    buildManifest: (): EditManifest => {
      const s = get();
      return {
        pages: s.pages,
        text_edits: Object.values(s.textEdits),
        text_additions: s.textAdditions,
        image_edits: Object.values(s.imageEdits),
        image_additions: s.imageAdditions,
        shapes: s.shapes,
        freehand: s.freehand,
        links: Object.values(s.links),
        form_updates: Object.values(s.formUpdates),
        annotations: Object.values(s.annotations),
        metadata: {
          title: s.metadata.title,
          author: s.metadata.author,
          subject: s.metadata.subject,
          keywords: s.metadata.keywords,
        },
      };
    },
  };
});

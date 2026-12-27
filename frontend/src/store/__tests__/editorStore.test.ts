import { beforeEach, describe, expect, it } from 'vitest';
import { useEditorStore } from '../editorStore';
import type { DocumentModel } from '../../types/pdf';

const mockDoc: DocumentModel = {
  session_id: 's1',
  filename: 'demo.pdf',
  page_count: 2,
  pages: [
    {
      page_uid: 'p1',
      source_doc_id: 'd1',
      source_page_index: 0,
      width_pt: 612,
      height_pt: 792,
      rotation: 0,
      is_scanned_like: false,
      text_runs: [
        {
          id: 't1',
          bbox: [72, 72, 200, 90],
          origin: [72, 86],
          text: 'Hello',
          is_multiline: false,
          font_id: 'f1',
          font_name: 'Helvetica',
          font_size_pt: 14,
          color_hex: '#000000',
          is_bold: false,
          is_italic: false,
          line_height: 1.2,
          letter_spacing: 0,
          align: 'left',
        },
      ],
      images: [],
      links: [],
      form_fields: [
        {
          id: 'fld1',
          xref: 42,
          field_name: 'name',
          field_type: 'text',
          rect: [100, 200, 250, 224],
          value: 'Alice',
          options: [],
        },
      ],
      annotations: [],
    },
    {
      page_uid: 'p2',
      source_doc_id: 'd1',
      source_page_index: 1,
      width_pt: 612,
      height_pt: 792,
      rotation: 0,
      is_scanned_like: false,
      text_runs: [],
      images: [],
      links: [],
      form_fields: [],
      annotations: [],
    },
  ],
  fonts: {},
  metadata: { title: 'Original', author: 'A', subject: '', keywords: '' },
  warnings: [],
  locked: false,
  is_signed: false,
  is_restricted: false,
};

describe('editorStore', () => {
  beforeEach(() => {
    useEditorStore.getState().initDocument(mockDoc);
  });

  it('supports undo, redo, and branch overwrite', () => {
    const store = useEditorStore.getState();
    store.updateMetadata({ title: 'V2' });
    store.updateMetadata({ title: 'V3' });
    expect(useEditorStore.getState().metadata.title).toBe('V3');

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().metadata.title).toBe('V2');

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().metadata.title).toBe('V3');

    useEditorStore.getState().undo();
    useEditorStore.getState().updateMetadata({ title: 'Branch' });
    expect(useEditorStore.getState().future.length).toBe(0);
    expect(useEditorStore.getState().metadata.title).toBe('Branch');
  });

  it('reorders, rotates, duplicates, and prevents deleting last page', () => {
    const store = useEditorStore.getState();
    store.reorderPages(0, 1);
    expect(useEditorStore.getState().pages.map((p) => p.page_uid)).toEqual(['p2', 'p1']);

    store.rotatePage('p1', 90);
    expect(useEditorStore.getState().pages[1].rotation_delta).toBe(90);
    store.rotatePage('p1', 270);
    expect(useEditorStore.getState().pages[1].rotation_delta).toBe(0);

    store.duplicatePage('p2');
    expect(useEditorStore.getState().pages.length).toBe(3);

    // Ensure duplicatePage remaps child element IDs so edits don't bleed across pages
    store.duplicatePage('p1');
    const stateAfterDup = useEditorStore.getState();
    const dupSpec = stateAfterDup.pages.find((p) => p.page_uid.startsWith('dup_') && p.source_page_index === 0)!;
    const dupDesc = stateAfterDup.originalPagesByUid[dupSpec.page_uid];
    expect(dupDesc.text_runs[0].id).not.toBe(mockDoc.pages[0].text_runs[0].id);
    expect(dupDesc.form_fields[0].id).not.toBe(mockDoc.pages[0].form_fields[0].id);

    store.deletePage('p1');
    store.deletePage('p2');
    store.deletePage(dupSpec.page_uid);
    const lastId = useEditorStore.getState().pages[0].page_uid;
    store.deletePage(lastId);
    expect(useEditorStore.getState().pages.length).toBe(1);
  });

  it('builds complete EditManifest with text, true_redact shape, and form updates', () => {
    const s = useEditorStore.getState();
    const run = mockDoc.pages[0].text_runs[0];
    s.ensureTextEdit('p1', run);
    s.updateTextEdit(run.id, { new_text: 'World' });
    s.addShape({
      id: 'sh1',
      page_uid: 'p1',
      kind: 'whiteout',
      true_redact: true,
      bbox: [10, 10, 90, 40],
      stroke_hex: '#000000',
      stroke_width_pt: 0,
      fill_hex: '#000000',
      opacity: 1,
    });
    s.upsertFormUpdate({
      id: 'fld1',
      page_uid: 'p1',
      xref: 42,
      field_name: 'name',
      field_type: 'text',
      value: 'Bob',
    });

    const manifest = useEditorStore.getState().buildManifest();
    expect(manifest.text_edits[0].new_text).toBe('World');
    expect(manifest.shapes[0].true_redact).toBe(true);
    expect(manifest.form_updates[0].xref).toBe(42);
    expect(manifest.form_updates[0].value).toBe('Bob');
  });
});

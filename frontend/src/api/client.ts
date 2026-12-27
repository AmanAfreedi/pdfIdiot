import type {
  AppendResponse,
  AssetResponse,
  DocumentModel,
  EditManifest,
  WarningItem,
} from '../types/pdf';

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === 'string') return data.detail;
  } catch {
    // ignore
  }
  return `Request failed (${res.status})`;
}

function parseWarningsHeader(res: Response): WarningItem[] {
  const raw = res.headers.get('X-PdfStudio-Warnings');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const apiClient = {
  async uploadPdf(file: File): Promise<DocumentModel> {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/sessions', { method: 'POST', body: form });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async createBlank(): Promise<DocumentModel> {
    const res = await fetch('/api/sessions?blank=true', { method: 'POST' });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async createSample(): Promise<DocumentModel> {
    const res = await fetch('/api/sessions?sample=true', { method: 'POST' });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async unlockSession(sessionId: string, password: string): Promise<DocumentModel> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async uploadAsset(sessionId: string, file: File): Promise<AssetResponse> {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/assets`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async appendPdf(sessionId: string, file: File): Promise<AppendResponse> {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/append`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async previewPage(
    sessionId: string,
    pageNum: number,
    ops: EditManifest,
    dpi = 144,
  ): Promise<{ blobUrl: string; warnings: WarningItem[] }> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_num: pageNum, ops, dpi }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    const blob = await res.blob();
    return {
      blobUrl: URL.createObjectURL(blob),
      warnings: parseWarningsHeader(res),
    };
  },

  async exportPdf(
    sessionId: string,
    ops: EditManifest,
    filename: string,
  ): Promise<{ blob: Blob; warnings: WarningItem[] }> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ops, filename }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    const blob = await res.blob();
    return {
      blob,
      warnings: parseWarningsHeader(res),
    };
  },

  async deleteSession(sessionId: string): Promise<void> {
    await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
  },

  pageRenderUrl(sessionId: string, sourceDocId: string, sourcePageIndex: number, dpi = 144): string {
    return `/api/sessions/${encodeURIComponent(sessionId)}/pages/${sourcePageIndex}/render?dpi=${dpi}&annots=false&source_doc_id=${encodeURIComponent(sourceDocId)}`;
  },

  pageThumbnailUrl(sessionId: string, sourceDocId: string, sourcePageIndex: number, dpi = 48): string {
    return `/api/sessions/${encodeURIComponent(sessionId)}/pages/${sourcePageIndex}/thumbnail?dpi=${dpi}&source_doc_id=${encodeURIComponent(sourceDocId)}`;
  },

  assetUrl(sessionId: string, assetId: string): string {
    return `/api/sessions/${encodeURIComponent(sessionId)}/assets/${encodeURIComponent(assetId)}`;
  },
};

import type { FontDescriptor } from '../types/pdf';

export const CURATED_FONT_FAMILIES = [
  'Arial',
  'Calibri',
  'Segoe UI',
  'Times New Roman',
  'Georgia',
  'Courier New',
  'Consolas',
] as const;

export function cssFallbackForClassification(
  cls: 'sans' | 'serif' | 'mono',
  family?: string | null,
): string {
  if (family) {
    if (cls === 'mono') return `"${family}", ui-monospace, "Courier New", monospace`;
    if (cls === 'serif') return `"${family}", Georgia, "Times New Roman", serif`;
    return `"${family}", "Open Sans", Arial, sans-serif`;
  }
  if (cls === 'mono') return '"Courier New", Consolas, ui-monospace, monospace';
  if (cls === 'serif') return '"Times New Roman", Georgia, serif';
  return 'Arial, "Open Sans", system-ui, sans-serif';
}

export function checkMissingGlyphs(
  text: string,
  ranges: [number, number][] | null | undefined,
): string[] {
  if (!ranges || ranges.length === 0) return [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const ch of text) {
    if (ch === '\n' || ch === '\r' || ch === '\t') continue;
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (!inSortedRanges(cp, ranges) && !seen.has(ch)) {
      seen.add(ch);
      missing.push(ch);
    }
  }
  return missing;
}

function inSortedRanges(cp: number, ranges: [number, number][]): boolean {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [start, end] = ranges[mid];
    if (cp < start) hi = mid - 1;
    else if (cp > end) lo = mid + 1;
    else return true;
  }
  return false;
}

export async function loadDocumentFonts(
  sessionId: string,
  fonts: Record<string, FontDescriptor>,
): Promise<Record<string, string>> {
  const loaded: Record<string, string> = {};
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') {
    return loaded;
  }
  const tasks = Object.values(fonts).map(async (f) => {
    if (!f.extractable || !f.format || (f.format !== 'ttf' && f.format !== 'otf' && f.format !== 'woff' && f.format !== 'woff2')) {
      return;
    }
    const safeFamily = `pdfstudio_${f.font_id.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    const url = `/api/sessions/${encodeURIComponent(sessionId)}/fonts/${encodeURIComponent(f.font_id)}`;
    try {
      const face = new FontFace(safeFamily, `url("${url}")`);
      const loadedFace = await face.load();
      document.fonts.add(loadedFace);
      loaded[f.font_id] = safeFamily;
    } catch {
      // Gracefully fall back if browser rejects a malformed embedded font stream
    }
  });
  await Promise.allSettled(tasks);
  return loaded;
}

export interface FontResolution {
  cssFamily: string;
  status: 'exact' | 'subset' | 'fallback';
  displayName: string;
  missingChars: string[];
}

export function resolveFontDisplay(
  text: string,
  fontId: string | null,
  requestedBold: boolean,
  requestedItalic: boolean,
  fallbackOverride: string | null,
  fonts: Record<string, FontDescriptor>,
  loadedFamilies: Record<string, string>,
): FontResolution {
  if (fallbackOverride) {
    const lower = fallbackOverride.toLowerCase();
    const cls: 'sans' | 'serif' | 'mono' =
      lower.includes('courier') || lower.includes('consolas') || lower.includes('mono')
        ? 'mono'
        : lower.includes('times') || lower.includes('georgia') || lower.includes('serif')
          ? 'serif'
          : 'sans';
    return {
      cssFamily: cssFallbackForClassification(cls, fallbackOverride),
      status: 'fallback',
      displayName: fallbackOverride,
      missingChars: [],
    };
  }

  const desc = fontId ? fonts[fontId] : undefined;
  if (!desc) {
    return {
      cssFamily: cssFallbackForClassification('sans', 'Arial'),
      status: 'fallback',
      displayName: 'Arial',
      missingChars: [],
    };
  }

  const styleMismatch = desc.is_bold !== requestedBold || desc.is_italic !== requestedItalic;
  if (styleMismatch) {
    // Check if another extracted font shares the same stem with requested style
    const stem = desc.base_family.split(/[-,_\s]/)[0].toLowerCase();
    const variant = Object.values(fonts).find(
      (f) =>
        f.is_bold === requestedBold &&
        f.is_italic === requestedItalic &&
        f.base_family.toLowerCase().startsWith(stem) &&
        f.extractable,
    );
    if (variant) {
      const missing = checkMissingGlyphs(text, variant.supported_unicode_ranges);
      const loadedName = loadedFamilies[variant.font_id];
      if (missing.length === 0 && loadedName) {
        return {
          cssFamily: `"${loadedName}", ${cssFallbackForClassification(variant.classification, variant.fallback_family)}`,
          status: variant.is_subset ? 'subset' : 'exact',
          displayName: variant.base_family,
          missingChars: [],
        };
      }
    }
    return {
      cssFamily: cssFallbackForClassification(desc.classification, desc.fallback_family),
      status: 'fallback',
      displayName: desc.fallback_family,
      missingChars: [],
    };
  }

  const loadedName = loadedFamilies[desc.font_id];
  if (desc.extractable && loadedName && desc.supported_unicode_ranges !== null) {
    const missing = checkMissingGlyphs(text, desc.supported_unicode_ranges);
    if (missing.length === 0) {
      return {
        cssFamily: `"${loadedName}", ${cssFallbackForClassification(desc.classification, desc.fallback_family)}`,
        status: desc.is_subset ? 'subset' : 'exact',
        displayName: desc.base_family,
        missingChars: [],
      };
    }
    return {
      cssFamily: cssFallbackForClassification(desc.classification, desc.fallback_family),
      status: 'fallback',
      displayName: desc.fallback_family,
      missingChars: missing,
    };
  }

  return {
    cssFamily: cssFallbackForClassification(desc.classification, desc.fallback_family),
    status: 'fallback',
    displayName: desc.fallback_family,
    missingChars: [],
  };
}

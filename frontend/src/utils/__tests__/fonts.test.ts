import { describe, expect, it } from 'vitest';
import { checkMissingGlyphs, resolveFontDisplay } from '../fonts';
import type { FontDescriptor } from '../../types/pdf';

describe('font utilities', () => {
  it('detects missing glyphs outside sorted Unicode ranges', () => {
    // Only covers 'I'(73), 'n'(110), 'v'(118), 'o'(111), 'i'(105), 'c'(99), 'e'(101), ' '(32)
    const ranges: [number, number][] = [
      [32, 32],
      [73, 73],
      [99, 99],
      [101, 101],
      [105, 105],
      [110, 111],
      [118, 118],
    ];
    expect(checkMissingGlyphs('Invoice', ranges)).toEqual([]);
    expect(checkMissingGlyphs('Invoice #9Z', ranges)).toEqual(['#', '9', 'Z']);
  });

  it('switches to fallback status when subset font lacks typed characters', () => {
    const fonts: Record<string, FontDescriptor> = {
      f1: {
        font_id: 'f1',
        pdf_name: 'ABCDEF+CustomSans',
        base_family: 'CustomSans',
        classification: 'sans',
        is_subset: true,
        is_bold: false,
        is_italic: false,
        extractable: true,
        pymupdf_usable: true,
        format: 'ttf',
        fallback_family: 'Arial',
        supported_unicode_ranges: [[65, 90]], // A-Z only
      },
    };
    const loaded = { f1: 'pdfstudio_f1' };

    const exactHit = resolveFontDisplay('HELLO', 'f1', false, false, null, fonts, loaded);
    expect(exactHit.status).toBe('subset');
    expect(exactHit.missingChars).toEqual([]);

    const fallbackHit = resolveFontDisplay('HELLO 123', 'f1', false, false, null, fonts, loaded);
    expect(fallbackHit.status).toBe('fallback');
    expect(fallbackHit.displayName).toBe('Arial');
    expect(fallbackHit.missingChars).toEqual([' ', '1', '2', '3']);
  });
});

import { describe, expect, it } from 'vitest';
import { bboxToStyle, effectivePageSize, ptToPx, pxToPt, snapValue } from '../coords';

describe('coords utilities', () => {
  it('round-trips pt <-> px accurately across zoom levels', () => {
    for (const zoom of [0.5, 1, 1.5, 2.5]) {
      const px = ptToPx(72, zoom);
      expect(px).toBeCloseTo(96 * zoom, 5);
      expect(pxToPt(px, zoom)).toBeCloseTo(72, 5);
    }
  });

  it('converts bbox to CSS rect dimensions', () => {
    const style = bboxToStyle([72, 36, 144, 108], 1);
    expect(style.left).toBeCloseTo(96, 5);
    expect(style.top).toBeCloseTo(48, 5);
    expect(style.width).toBeCloseTo(96, 5);
    expect(style.height).toBeCloseTo(96, 5);
  });

  it('swaps width/height for 90 and 270 degree rotations', () => {
    expect(effectivePageSize(612, 792, 0)).toEqual({ widthPt: 612, heightPt: 792 });
    expect(effectivePageSize(612, 792, 90)).toEqual({ widthPt: 792, heightPt: 612 });
    expect(effectivePageSize(612, 792, 180)).toEqual({ widthPt: 612, heightPt: 792 });
    expect(effectivePageSize(612, 792, 270)).toEqual({ widthPt: 792, heightPt: 612 });
    expect(effectivePageSize(612, 792, -90)).toEqual({ widthPt: 792, heightPt: 612 });
  });

  it('snaps within threshold and reports active guide', () => {
    expect(snapValue(102, [100, 200], 5)).toEqual({ value: 100, guide: 100 });
    expect(snapValue(110, [100, 200], 5)).toEqual({ value: 110, guide: null });
  });
});

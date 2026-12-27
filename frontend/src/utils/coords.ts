import type { BBox } from '../types/pdf';

const PT_TO_PX_BASE = 96 / 72;

export function ptToPx(pt: number, zoom: number): number {
  return pt * PT_TO_PX_BASE * zoom;
}

export function pxToPt(px: number, zoom: number): number {
  if (zoom <= 0) return 0;
  return px / (PT_TO_PX_BASE * zoom);
}

export function bboxToStyle(bbox: BBox, zoom: number): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const [x0, y0, x1, y1] = bbox;
  return {
    left: ptToPx(x0, zoom),
    top: ptToPx(y0, zoom),
    width: Math.max(2, ptToPx(x1 - x0, zoom)),
    height: Math.max(2, ptToPx(y1 - y0, zoom)),
  };
}

export function normalizeBBox(a: [number, number], b: [number, number]): BBox {
  return [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
  ];
}

export function effectivePageSize(
  widthPt: number,
  heightPt: number,
  rotationDelta: number,
): { widthPt: number; heightPt: number } {
  const normalized = ((rotationDelta % 360) + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { widthPt: heightPt, heightPt: widthPt };
  }
  return { widthPt, heightPt };
}

export function snapValue(
  value: number,
  targets: number[],
  thresholdPt = 5,
): { value: number; guide: number | null } {
  let best = value;
  let guide: number | null = null;
  let bestDist = thresholdPt;
  for (const t of targets) {
    const dist = Math.abs(value - t);
    if (dist <= bestDist) {
      bestDist = dist;
      best = t;
      guide = t;
    }
  }
  return { value: best, guide };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

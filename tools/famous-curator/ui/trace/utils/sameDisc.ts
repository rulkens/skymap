import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';

/** Whether two discs, in one image's pixels, are the same but for rounding. */
export function sameDisc(a: DiscGeometry, b: DiscGeometry): boolean {
  return (
    Math.hypot(a.centerPx[0] - b.centerPx[0], a.centerPx[1] - b.centerPx[1]) < 0.5 &&
    Math.abs(a.radiusPx - b.radiusPx) < 0.5 &&
    Math.abs(a.paDeg - b.paDeg) < 0.05 &&
    Math.abs(a.axisRatio - b.axisRatio) < 0.001
  );
}

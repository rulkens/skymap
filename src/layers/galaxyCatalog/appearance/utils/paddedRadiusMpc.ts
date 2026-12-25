/**
 * The padded billboard radius shared by the point soft glow, the procedural
 * disc and the uncalibrated textured disc: one 4× padding and one 30-kpc
 * missing-diameter floor, so those three hand off without a size step. A
 * calibrated famous picture is not padded (`resolveDiskPlacement`), so a famous
 * galaxy's glows are drawn scaled down to match it (`glowSizeScale`).
 *
 * ## Return value convention
 *
 * Returns the padded *half-extent* (radius) in Mpc — the natural unit
 * for the points pipeline's billboard math. Subsystems that store the
 * *full quad extent* (procedural disk, textured thumbnail — both store
 * 'posSize.w' as diameter so their vertex stage can halve at corner
 * expansion) call this helper and double the result at the call site.
 * The doubling is explicit at each site to make the convention switch
 * visible rather than hidden inside the helper.
 */

import { FALLBACK_DIAMETER_KPC } from '../data/fallbackDiameterKpc';
import { THUMBNAIL_FOOTPRINT_PADDING } from '../data/thumbnailFootprintPadding.constants';

export function paddedRadiusMpc(diameterKpc: number): number {
  const safeDKpc = diameterKpc > 0 ? diameterKpc : FALLBACK_DIAMETER_KPC;
  return ((safeDKpc / 2) * THUMBNAIL_FOOTPRINT_PADDING) / 1000;
}

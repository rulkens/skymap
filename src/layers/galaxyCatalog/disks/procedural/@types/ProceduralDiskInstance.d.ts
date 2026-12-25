import type { DiskPlacement } from '../../textured/@types/DiskPlacement';
import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';

/**
 * ProceduralDiskInstance — one entry in the procedural-disk pass's per-instance
 * vertex buffer: a 3D-oriented quad per galaxy, no atlas UV rect.
 *
 *   - `sizeWorldMpc` is the FULL quad extent, `(diameterKpc/1000) * 4` (unpadded for a
 *     famous galaxy, `footprintScale`); shaders halve it.
 *   - `axisRatio` is b/a in (0.05, 1]; `positionAngleDeg` is east-of-north, [0, 180).
 *   - `colourIndex` is normalised 0..2, the scalar behind the points colour ramp.
 *   - `crossfadeAlpha` fades in 0 below 8 px to 1 above 14 px (smoothstep).
 *   - `procFadeOut` fades the disk out in lockstep with a famous WebP fading in;
 *     1.0 otherwise (SDSS / DSS thumbnails rely on the procedural pattern
 *     filling the ellipse).
 */
export type ProceduralDiskInstance = {
  /** A calibrated famous picture's frame: the pick draws this, not the glow. */
  pickPlacement?: DiskPlacement;
  x: number;
  y: number;
  z: number;
  sizeWorldMpc: number;
  axisRatio: number;
  positionAngleDeg: number;
  colourIndex: number;
  crossfadeAlpha: number;
  procFadeOut: number;
  /** The catalog value, CPU-only; the renderer maps it to the pick word's code. */
  source: GalaxyCatalogId;
  /** The record's pick index (`pickOfOrdinal`) — the localIdx half of the packed pick id. */
  localIdx: number;
  /**
   * Effective amplitude `min(rawSbAmp, sbMax) * sbScale * sbBoost * brightness`,
   * pre-scaled per frame so slider moves need no uniform change.
   */
  sbAmp: number;
};

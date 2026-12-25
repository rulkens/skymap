import { paddedRadiusMpc } from '../../appearance/utils/paddedRadiusMpc';

/**
 * diskQuadExtentMpc — full world-space extent of a galaxy's disk quad.
 *
 * `paddedRadiusMpc` gives the disk's padded *radius* in Mpc; the disk quad's
 * `posSize.w` slot stores the FULL extent because the vertex stage halves it
 * back to a radius at corner expansion. So the planners emit `radius · 2`.
 *
 * The procedural discs and uncalibrated textured discs share it, scaled by
 * `footprintScale`; a calibrated picture does not (`resolveDiskPlacement`).
 */
export function diskQuadExtentMpc(diameterKpc: number): number {
  return paddedRadiusMpc(diameterKpc) * 2;
}

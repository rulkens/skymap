import { MIN_DISTANCE_MPC } from '../../../utils/camera/orbitCamera/clampDistance';

// The halo sits just outside the subject's silhouette.
const RING_APPARENT_SCALE = 1.5;
// Far-field floor, in point sizes: the ring stays a legible dot around a sub-pixel subject.
const RING_FLOOR_POINT_SIZES = 6;

/**
 * Screen radius (px) of the selection halo around a subject of drawn radius `radiusMpc`: 1.5× its
 * apparent radius, never under `pointSizePx · 6`. The apparent radius comes back too, for the
 * caller's `overflowFade`.
 */
export function selectionRingRadiusPx(
  radiusMpc: number,
  camDistMpc: number,
  pxPerRad: number,
  pointSizePx: number,
): { ringRadiusPx: number; apparentRadiusPx: number } {
  // Divide guard only: real distances to a planet are far below any Mpc-scale floor.
  const apparentRadiusPx = (radiusMpc / Math.max(camDistMpc, MIN_DISTANCE_MPC)) * pxPerRad;
  return {
    ringRadiusPx: Math.max(
      pointSizePx * RING_FLOOR_POINT_SIZES,
      RING_APPARENT_SCALE * apparentRadiusPx,
    ),
    apparentRadiusPx,
  };
}

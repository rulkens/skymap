import type { PupilRemap } from '../@types/PupilRemap';

/**
 * Where iris tissue now at `radiusMm` (mm) sat at rest: r0² = r² + w(r)·(R0² − P²), w = 1 inside
 * the hold (area-preserving), smoothstep down to 0 at the root, so the root never moves.
 * Monotonic over the pupil range: d(r0²)/dr = 2r + w'·(R0² − P²), and w' ≤ 0 is too gentle to
 * cancel 2r even at the narrowest pupil (test). Radii inside the pupil read as the pupil's own.
 */
export function irisRestRadius(radiusMm: number, remap: PupilRemap): number {
  const radius = Math.max(radiusMm, remap.pupilRadiusMm);
  const along = Math.min(
    1,
    Math.max(0, (radius - remap.holdRadiusMm) / (remap.rootRadiusMm - remap.holdRadiusMm)),
  );
  const weight = 1 - along * along * (3 - 2 * along);
  return Math.sqrt(radius * radius + weight * remap.restMinusPupilSqMm2);
}

import type { DustMap } from '../../../@types/trace/DustMap';

/**
 * Bilinear column and coverage at a disc-plane point: cells are centred half a step in, rings
 * spaced in log radius. Null outside the map.
 */
export function sampleDust(
  map: DustMap,
  angle: number,
  radius: number,
): { column: number; covered: boolean } | null {
  const { az, rings, rMin, rMax, column, coverage } = map;
  if (radius > rMax) return null;
  const turn = angle / (2 * Math.PI);
  const a = (turn - Math.floor(turn)) * az - 0.5 + az;
  const ring = (Math.log(Math.max(radius, rMin) / rMin) / Math.log(rMax / rMin)) * rings - 0.5;
  const j = Math.min(rings - 1, Math.max(0, ring));
  const j0 = Math.floor(j);
  const j1 = Math.min(rings - 1, j0 + 1);
  const i0 = Math.floor(a) % az;
  const i1 = (i0 + 1) % az;
  const fa = a - Math.floor(a);
  const fj = j - j0;
  return {
    column:
      (column[j0 * az + i0]! * (1 - fa) + column[j0 * az + i1]! * fa) * (1 - fj) +
      (column[j1 * az + i0]! * (1 - fa) + column[j1 * az + i1]! * fa) * fj,
    covered: coverage[Math.round(j) * az + i0]! > 0,
  };
}

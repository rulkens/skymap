import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { dustExtinctionRgb } from './dustExtinctionRgb';
import { stretchExtinctionChroma } from './stretchExtinctionChroma';

/** The per-channel extinction coefficients every dust consumer packs: CCM89 at `rv`, then the green-anchored redness stretch. */
export function extinctionKRgb(rv: number, redness: number): Vec3 {
  return stretchExtinctionChroma(dustExtinctionRgb(rv), redness);
}

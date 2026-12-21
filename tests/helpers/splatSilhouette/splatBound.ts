import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { SplatAxes } from './@types/SplatAxes';
import type { SplatSlopeBound } from './@types/SplatSlopeBound';
import { SPLAT_SILHOUETTE_CONSTANTS } from './splatSilhouetteConstants';
import { tangentInterval } from './tangentInterval';

const { SPLAT_CUT, SPLAT_UNBOUNDED } = SPLAT_SILHOUETTE_CONSTANTS;
const UNIT_AXES: SplatAxes = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };

/**
 * `splatNdc`'s bound in `lib/splatSilhouette.wesl`, before the frustum clamp
 * and the padding. `center` and `axes` are in boundRadius units, so the
 * truncation sphere is the unit axes' own ellipsoid, at `SPLAT_CUT` whatever
 * the ellipsoid's cut.
 */
export function splatBound(center: Readonly<Vec3>, axes: SplatAxes, cut: number): SplatSlopeBound {
  const [cx, cy, cz] = center;
  const lo: Vec2 = [-SPLAT_UNBOUNDED, -SPLAT_UNBOUNDED];
  const hi: Vec2 = [SPLAT_UNBOUNDED, SPLAT_UNBOUNDED];
  for (const [body, bodyCut] of [
    [axes, cut],
    [UNIT_AXES, SPLAT_CUT],
  ] as const) {
    const x = tangentInterval(bodyCut * bodyCut, cx, cz, body.right, body.forward);
    const y = tangentInterval(bodyCut * bodyCut, cy, cz, body.up, body.forward);
    lo[0] = Math.max(lo[0], x[0]);
    lo[1] = Math.max(lo[1], y[0]);
    hi[0] = Math.min(hi[0], x[1]);
    hi[1] = Math.min(hi[1], y[1]);
  }
  if (lo[0] > hi[0] || lo[1] > hi[1]) return null;
  return { lo, hi };
}

/**
 * writeOrbitTrailRecord — writes one conic as row `row` of the orbit-trail columns (one per
 * `OrbitInstance` field), or writes nothing and returns false when the orbit is deep sub-pixel or
 * wholly behind the camera. Every 3-vector field is padded to four lanes: the fourth is unused.
 * HARD INVARIANT: `slabVp` is `view.slab.vp`, NOT `view.vp` (see `composeOrbitConic`).
 */

import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { OrbitTrailColumns } from '../../services/gpu/renderers/bodies/@types/OrbitTrailColumns';
import type { OrbitConic } from '../../@types/scene/OrbitConic';
import { RENDER_ORIGIN_MPC } from '../../data/renderOrigin';
import { CULL_PX, FULL_PX } from '../../data/bodies/orbitTrailConstants';
import { composeOrbitConic } from '../camera/bodyCompose/composeOrbitConic';
import { apparentSizePx } from '../math/apparentSizePx';
import { eyeRelativeOrbitBasisKm } from './eyeRelativeOrbitBasisKm';

export function writeOrbitTrailRecord(
  input: OrbitConic & {
    readonly slabVp: Float64Array;
    readonly viewportPx: Readonly<Vec2>;
    readonly eyeMpc: Readonly<Vec3>;
    readonly pxPerRad: number;
    readonly color: Readonly<Vec3>;
    readonly fade: number;
  },
  columns: OrbitTrailColumns,
  row: number,
): boolean {
  const { eyeMpc, centerMpc, semiMajorMpc, semiMinorMpc, viewportPx } = input;
  const distanceMpc = Math.hypot(
    centerMpc[0] - eyeMpc[0],
    centerMpc[1] - eyeMpc[1],
    centerMpc[2] - eyeMpc[2],
  );
  const semiMajorLenMpc = Math.hypot(semiMajorMpc[0], semiMajorMpc[1], semiMajorMpc[2]);
  const diameterPx = apparentSizePx({
    diameterKpc: 2 * semiMajorLenMpc * 1000,
    distanceMpc,
    pxPerRad: input.pxPerRad,
  });
  if (diameterPx < CULL_PX) return false;
  const alpha = Math.min(1, (diameterPx - CULL_PX) / (FULL_PX - CULL_PX)) * input.fade;

  const { ginv, clipBasis, arc } = composeOrbitConic(
    input.slabVp,
    centerMpc,
    semiMajorMpc,
    semiMinorMpc,
    viewportPx,
    RENDER_ORIGIN_MPC,
  );
  if (arc[1] <= 0) return false;
  const v4 = row * 4;
  columns.ginv0.set(ginv.subarray(0, 4), v4);
  columns.ginv1.set(ginv.subarray(4, 8), v4);
  columns.ginv2.set(ginv.subarray(8, 12), v4);
  const { params, phase } = columns;
  params[v4] = input.color[0];
  params[v4 + 1] = input.color[1];
  params[v4 + 2] = input.color[2];
  params[v4 + 3] = input.eccentricity;
  phase[v4] = input.meanAnomalyRad;
  phase[v4 + 1] = alpha;
  phase[v4 + 2] = viewportPx[0]; // ribbon vertex stage's divisor
  phase[v4 + 3] = viewportPx[1];
  columns.cc.set(clipBasis[0], v4);
  columns.ac.set(clipBasis[1], v4);
  columns.bc.set(clipBasis[2], v4);
  columns.arc[row * 2] = arc[0];
  columns.arc[row * 2 + 1] = arc[1];
  eyeRelativeOrbitBasisKm({ eyeMpc, centerMpc, semiMajorMpc, semiMinorMpc }, columns, row);
  return true;
}

import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';

/** Of `vertices`, the one farthest out along `axis` from `centre` whose surface also faces that
 * way: its reach times its normal's share of the axis. The plain farthest vertex is often an open
 * edge (where the membrane is cut from the dendrites), whose normal looks sideways. Null when none faces it. */
export function outermostVertexAlong(
  part: CellRoleMesh,
  vertices: Uint32Array,
  axis: Readonly<Vec3>,
  centre: Readonly<Vec3>,
): number | null {
  const { positions: p, normals: n } = part.mesh;
  let best: number | null = null;
  let bestScore = 0;
  for (const v of vertices) {
    const out =
      (p[3 * v]! - centre[0]) * axis[0] +
      (p[3 * v + 1]! - centre[1]) * axis[1] +
      (p[3 * v + 2]! - centre[2]) * axis[2];
    const facing = n[3 * v]! * axis[0] + n[3 * v + 1]! * axis[1] + n[3 * v + 2]! * axis[2];
    const length = Math.hypot(n[3 * v]!, n[3 * v + 1]!, n[3 * v + 2]!) || 1;
    const score = out * Math.max(0, facing / length);
    if (score > bestScore) [best, bestScore] = [v, score];
  }
  return best;
}

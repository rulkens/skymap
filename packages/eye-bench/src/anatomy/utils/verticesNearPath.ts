import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

/** Those of `vertices` within `reachUm` of the polyline `pathUm` (µm, the file's frame). */
export function verticesNearPath(
  part: CellRoleMesh,
  vertices: Uint32Array,
  pathUm: readonly Readonly<Vec3>[],
  reachUm: number,
): Uint32Array {
  const p = part.mesh.positions;
  return vertices.filter((v) => {
    const q = [p[3 * v]!, p[3 * v + 1]!, p[3 * v + 2]!];
    for (let i = 1; i < pathUm.length; i++) {
      const [a, b] = [pathUm[i - 1]!, pathUm[i]!];
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const aq = [q[0]! - a[0], q[1]! - a[1], q[2]! - a[2]];
      const t = Math.min(
        1,
        Math.max(
          0,
          (aq[0]! * ab[0]! + aq[1]! * ab[1]! + aq[2]! * ab[2]!) /
            (ab[0]! ** 2 + ab[1]! ** 2 + ab[2]! ** 2),
        ),
      );
      const d2 =
        (aq[0]! - t * ab[0]!) ** 2 + (aq[1]! - t * ab[1]!) ** 2 + (aq[2]! - t * ab[2]!) ** 2;
      if (d2 <= reachUm * reachUm) return true;
    }
    return false;
  });
}

import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import type { BoundingSphere } from '../../../@types/mesh/BoundingSphere';

/** The vertices of a part inside `sphere`: where it reaches into another part's bounds. */
export function verticesWithin(
  part: CellRoleMesh,
  { centre, radius }: BoundingSphere,
): Uint32Array {
  const p = part.mesh.positions;
  const out: number[] = [];
  for (let v = 0; 3 * v < p.length; v++) {
    const d2 =
      (p[3 * v]! - centre[0]) ** 2 +
      (p[3 * v + 1]! - centre[1]) ** 2 +
      (p[3 * v + 2]! - centre[2]) ** 2;
    if (d2 <= radius * radius) out.push(v);
  }
  return Uint32Array.from(out);
}

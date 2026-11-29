import type { CellItem } from '../../../@types/anatomy/CellItem';
import type { BoundingSphere } from '../../../@types/mesh/BoundingSphere';

/** The sphere round all of `items`' vertices, centred on their centroid. */
export function boundingSphereOf(items: readonly CellItem[]): BoundingSphere {
  let [sx, sy, sz, n] = [0, 0, 0, 0];
  for (const { part, vertices } of items) {
    const p = part.mesh.positions;
    for (const v of vertices) {
      sx += p[3 * v]!;
      sy += p[3 * v + 1]!;
      sz += p[3 * v + 2]!;
      n++;
    }
  }
  const centre: [number, number, number] = [sx / n, sy / n, sz / n];
  let r2 = 0;
  for (const { part, vertices } of items) {
    const p = part.mesh.positions;
    for (const v of vertices) {
      r2 = Math.max(
        r2,
        (p[3 * v]! - centre[0]) ** 2 +
          (p[3 * v + 1]! - centre[1]) ** 2 +
          (p[3 * v + 2]! - centre[2]) ** 2,
      );
    }
  }
  return { centre, radius: Math.sqrt(r2) };
}

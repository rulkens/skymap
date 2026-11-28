import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';

/** The vertex of `parts` nearest their vertices' centroid: for a tube-shaped part the centroid sits
 * inside the belly, so this lands on its surface about midway along, and it follows the mesh. */
export function surfacePointNearCentroid(parts: readonly EyeMeshPart[]): EyeAnchor {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let count = 0;
  for (const { positions } of parts) {
    for (let i = 0; i + 2 < positions.length; i += 3) {
      sx += positions[i]!;
      sy += positions[i + 1]!;
      sz += positions[i + 2]!;
      count++;
    }
  }
  if (count === 0) throw new Error('surfacePointNearCentroid: no vertices');
  const [cx, cy, cz] = [sx / count, sy / count, sz / count];
  let best: { part: EyeMeshPart; i: number } | null = null;
  let bestD2 = Infinity;
  for (const part of parts) {
    const p = part.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      const d2 = (p[i]! - cx) ** 2 + (p[i + 1]! - cy) ** 2 + (p[i + 2]! - cz) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { part, i };
      }
    }
  }
  const { part, i } = best!;
  const n = part.normals;
  return {
    at: [part.positions[i]!, part.positions[i + 1]!, part.positions[i + 2]!],
    normal: [n[i]!, n[i + 1]!, n[i + 2]!],
  };
}

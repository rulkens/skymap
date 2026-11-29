import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';

/**
 * Where the cut plane crosses a solid part's meshes (a muscle, the nerve), as cut-face anchors: one
 * per loop the plane cuts, at the mean of its edge crossings, inside the face for a tube's convex
 * section. A vertex counts on the removed side past the plane (`> offset`), as the renderer clips, so
 * a crossed triangle has two crossed edges, which join one loop. An edge is known by its crossing
 * point, not its vertex pair, so a UV seam's doubled vertices do not split a loop. O(vertices + triangles).
 */
export function meshSectionAnchors(
  parts: readonly EyeMeshPart[],
  clipPlane: EyeOpenings['clipPlane'],
): EyeAnchor[] {
  const [nx, ny, nz, offset] = clipPlane;
  if (nx === 0 && ny === 0 && nz === 0) return [];
  // Each crossing point once, with a union-find parent.
  const crossingOf = new Map<string, number>();
  const points: number[] = [];
  const parent: number[] = [];
  const root = (k: number): number => {
    while (parent[k] !== k) k = parent[k] = parent[parent[k]!]!;
    return k;
  };
  for (const { positions: p, indices } of parts) {
    const count = p.length / 3;
    const side = new Float64Array(count);
    let removed = 0;
    for (let v = 0; v < count; v++) {
      side[v] = nx * p[3 * v]! + ny * p[3 * v + 1]! + nz * p[3 * v + 2]! - offset;
      if (side[v]! > 0) removed++;
    }
    if (removed === 0 || removed === count) continue;
    // From the kept end to the removed one always, so a seam's twin edge gives the same bits.
    const crossing = (kept: number, gone: number): number => {
      const t = side[kept]! / (side[kept]! - side[gone]!);
      const at = [0, 1, 2].map((c) => p[3 * kept + c]! + t * (p[3 * gone + c]! - p[3 * kept + c]!));
      const key = at.join(',');
      const known = crossingOf.get(key);
      if (known !== undefined) return known;
      points.push(...at);
      parent.push(parent.length);
      crossingOf.set(key, parent.length - 1);
      return parent.length - 1;
    };
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
      const [ra, rb, rc] = [side[a]! > 0, side[b]! > 0, side[c]! > 0];
      if (ra === rb && rb === rc) continue;
      // The vertex alone on its side ends both crossed edges.
      const [lone, u, w] = ra === rb ? [c, a, b] : ra === rc ? [b, c, a] : [a, b, c];
      const [first, second] =
        side[lone]! > 0
          ? [crossing(u, lone), crossing(w, lone)]
          : [crossing(lone, u), crossing(lone, w)];
      parent[root(first)] = root(second);
    }
  }
  const loops = new Map<number, [number, number, number, number]>();
  parent.forEach((_, k) => {
    const sum = loops.get(root(k)) ?? [0, 0, 0, 0];
    for (let c = 0; c < 3; c++) sum[c] = sum[c]! + points[3 * k + c]!;
    sum[3]++;
    loops.set(root(k), sum);
  });
  return [...loops.values()].map(([x, y, z, n]) => ({
    at: [x / n, y / n, z / n],
    normal: [nx, ny, nz],
    onCut: true,
  }));
}

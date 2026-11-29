import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';
import type { EyeSurfaceFoot } from '../../@types/geometry/EyeSurfaceFoot';
import { closestPointOnTriangle } from './closestPointOnTriangle';

// The 27 cells round a query's own, its own first.
const NEIGHBOURS = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z])))
  .sort((p, q) => Math.hypot(...p) - Math.hypot(...q));

/** A lookup of the point of `surface` nearest a query point, or null when none lies within
 * `reachMm`. Triangles are binned in cubes `reachMm` wide, so a query tests the 27 round it, each
 * triangle first against its bounding sphere. */
export function surfaceFootFinder(
  surface: EyeMeshPart,
  reachMm: number,
): (point: Vec3) => EyeSurfaceFoot | null {
  const { positions, normals, indices } = surface;
  const triangles = indices.length / 3;
  const cellOf = (value: number) => Math.floor(value / reachMm);
  // Cell coordinates stay well inside ±512 for an eye-sized mesh at any reach over 0.05 mm.
  const keyOf = (x: number, y: number, z: number) =>
    ((x + 512) * 1024 + (y + 512)) * 1024 + z + 512;
  const spheres = new Float32Array(4 * triangles);
  const cells = new Map<number, number[]>();
  for (let triangle = 0; triangle < triangles; triangle++) {
    const corners = [0, 1, 2].map((which) => 3 * indices[3 * triangle + which]!);
    const along = (axis: number) => corners.map((at) => positions[at + axis]!);
    const centre = [0, 1, 2].map((axis) => along(axis).reduce((sum, value) => sum + value) / 3);
    const radius = Math.max(
      ...corners.map((at) =>
        Math.hypot(...centre.map((value, axis) => positions[at + axis]! - value)),
      ),
    );
    spheres.set([...centre, radius], 4 * triangle);
    const [low, high] = [Math.min, Math.max].map((pick) =>
      [0, 1, 2].map((axis) => cellOf(pick(...along(axis)))),
    ) as [number[], number[]];
    for (let x = low[0]!; x <= high[0]!; x++)
      for (let y = low[1]!; y <= high[1]!; y++)
        for (let z = low[2]!; z <= high[2]!; z++) {
          const list = cells.get(keyOf(x, y, z));
          if (list === undefined) cells.set(keyOf(x, y, z), [triangle]);
          else list.push(triangle);
        }
  }
  const weights: Vec3 = [0, 0, 0];
  const bestWeights: Vec3 = [0, 0, 0];
  return (point) => {
    let best = -1;
    let bestSquared = reachMm * reachMm;
    const home = [cellOf(point[0]), cellOf(point[1]), cellOf(point[2])] as const;
    // The home cell first, so the bound is tight before the neighbours; a neighbour whose box
    // lies beyond the best so far is skipped whole.
    for (const step of NEIGHBOURS) {
      let gapSquared = 0;
      for (let axis = 0; axis < 3; axis++) {
        const low = home[axis]! * reachMm;
        const gap =
          step[axis]! < 0 ? point[axis]! - low : step[axis]! > 0 ? low + reachMm - point[axis]! : 0;
        gapSquared += gap * gap;
      }
      if (gapSquared >= bestSquared) continue;
      const list = cells.get(keyOf(home[0] + step[0]!, home[1] + step[1]!, home[2] + step[2]!));
      for (const triangle of list ?? []) {
        const s = 4 * triangle;
        const dx = point[0] - spheres[s]!;
        const dy = point[1] - spheres[s + 1]!;
        const dz = point[2] - spheres[s + 2]!;
        const bound = Math.sqrt(bestSquared) + spheres[s + 3]!;
        if (dx * dx + dy * dy + dz * dz >= bound * bound) continue;
        const t = 3 * triangle;
        const [a, b, c] = [3 * indices[t]!, 3 * indices[t + 1]!, 3 * indices[t + 2]!];
        closestPointOnTriangle(point, positions, a, b, c, weights);
        let squared = 0;
        for (let axis = 0; axis < 3; axis++) {
          const offset =
            weights[0] * positions[a + axis]! +
            weights[1] * positions[b + axis]! +
            weights[2] * positions[c + axis]! -
            point[axis]!;
          squared += offset * offset;
        }
        if (squared >= bestSquared) continue;
        bestSquared = squared;
        best = triangle;
        [bestWeights[0], bestWeights[1], bestWeights[2]] = weights;
      }
    }
    if (best < 0) return null;
    const corners = [0, 1, 2].map((which) => 3 * indices[3 * best + which]!);
    const blend = (values: Float32Array, axis: number) =>
      corners.reduce((sum, at, which) => sum + bestWeights[which]! * values[at + axis]!, 0);
    const position: Vec3 = [blend(positions, 0), blend(positions, 1), blend(positions, 2)];
    const normal: Vec3 = [blend(normals, 0), blend(normals, 1), blend(normals, 2)];
    const size = Math.hypot(...normal);
    return { position, normal: [normal[0] / size, normal[1] / size, normal[2] / size] };
  };
}

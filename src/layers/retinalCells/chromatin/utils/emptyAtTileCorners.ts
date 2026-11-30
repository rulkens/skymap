import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { NucleusMask } from '../@types/NucleusMask';
import { chromatinDepthTo } from './chromatinDepthTo';

/** How much of the sight line from `camera` to each of a tile's eight corners holds no chromatin,
 * µm, in the tile's own corner order (x fastest, then y, then z, as retinalCells/chromatin/vertex.wesl
 * `emptyAt` reads them). Each value is a function of the corner's cell point alone, so tiles sharing
 * a corner share its value whatever their turns, and the haze interpolated between them has no seam
 * at a tile face. `centreUm` and `cut` in the cell's µm, `turn` row-major (`properCubeRotations`),
 * `sideUm` the tile's side. */
export function emptyAtTileCorners(
  mask: NucleusMask,
  camera: Vec3,
  cut: Vec4,
  centreUm: Vec3,
  turn: readonly number[],
  sideUm: number,
): number[] {
  return Array.from({ length: 8 }, (_, corner) => {
    const local = [corner & 1, (corner >> 1) & 1, corner >> 2].map((bit) => (bit - 0.5) * sideUm);
    const point = [0, 1, 2].map(
      (row) =>
        centreUm[row]! +
        turn[3 * row]! * local[0]! +
        turn[3 * row + 1]! * local[1]! +
        turn[3 * row + 2]! * local[2]!,
    ) as Vec3;
    const reach = Math.hypot(point[0] - camera[0], point[1] - camera[1], point[2] - camera[2]);
    return reach - chromatinDepthTo(mask, camera, point, cut);
  });
}

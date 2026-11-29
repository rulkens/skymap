import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { NucleusMask } from '../@types/NucleusMask';
import { stepsInBox } from './stepsInBox';

const INSIDE = 128;

/** How much chromatin a sight line from `from` to `to` crosses, µm: its length inside `mask`
 * (nearest voxel, steps of one voxel) on the kept side of `cut` (n·x > w cut away, all zero for
 * none). A tile this deep behind other chromatin is hidden by it (`planChromatinDraw`). */
export function chromatinDepthTo(mask: NucleusMask, from: Vec3, to: Vec3, cut: Vec4): number {
  const { originUm: o, voxelUm: v, dims, data } = mask;
  const [nx, ny, nz] = dims;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const steps = Math.ceil(length / v);
  // Only steps inside the mask can count, so a far camera marches no farther than a near one; the
  // box is a voxel wider than the mask so no rounding drops a step the mask holds.
  const [first, last] = stepsInBox(
    from,
    to,
    steps,
    [o[0] - v, o[1] - v, o[2] - v],
    [o[0] + (nx + 1) * v, o[1] + (ny + 1) * v, o[2] + (nz + 1) * v],
  );
  let depth = 0;
  for (let s = first; s <= last; s++) {
    const f = (s + 0.5) / steps;
    const x = from[0] + (to[0] - from[0]) * f;
    const y = from[1] + (to[1] - from[1]) * f;
    const z = from[2] + (to[2] - from[2]) * f;
    if (cut[0] * x + cut[1] * y + cut[2] * z > cut[3]) continue;
    const i = Math.floor((x - o[0]) / v);
    const j = Math.floor((y - o[1]) / v);
    const k = Math.floor((z - o[2]) / v);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
    if (data[i + nx * (j + ny * k)]! >= INSIDE) depth += length / steps;
  }
  return depth;
}

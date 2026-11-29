import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../shared/src/@types/math/Vec4';
import type { NucleusMask } from '../../../@types/chromatin/NucleusMask';

const INSIDE = 128;

/** How much chromatin a sight line from `from` to `to` crosses, µm: its length inside `mask`
 * (nearest voxel, steps of one voxel) on the kept side of `cut` (n·x > w cut away, all zero for
 * none). A tile this deep behind other chromatin is hidden by it (`planChromatinDraw`). */
export function chromatinDepthTo(mask: NucleusMask, from: Vec3, to: Vec3, cut: Vec4): number {
  const { originUm: o, voxelUm: v, dims, data } = mask;
  const [nx, ny, nz] = dims;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const steps = Math.ceil(length / v);
  let depth = 0;
  for (let s = 0; s < steps; s++) {
    const f = (s + 0.5) / steps;
    const p = [0, 1, 2].map((a) => from[a]! + (to[a]! - from[a]!) * f);
    if (cut[0] * p[0]! + cut[1] * p[1]! + cut[2] * p[2]! > cut[3]) continue;
    const i = Math.floor((p[0]! - o[0]) / v);
    const j = Math.floor((p[1]! - o[1]) / v);
    const k = Math.floor((p[2]! - o[2]) / v);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
    if (data[i + nx * (j + ny * k)]! >= INSIDE) depth += length / steps;
  }
  return depth;
}

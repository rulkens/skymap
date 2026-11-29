import type { NucleusMask } from '../../../@types/chromatin/NucleusMask';
import { CHROMATIN_INTERIOR_KEEP, CHROMATIN_RIM_UM } from '../data/chromatinLod.constants';

const EMPTY_BELOW = 128;

/** Per voxel of `mask`, the share of its chromatin kept far off (unorm8, the mask's layout), from
 * the empty share (the envelope's outside, the nucleolus) of the cube CHROMATIN_RIM_UM round it: a
 * voxel on a flat wall sees half its cube empty and keeps all, one RIM_UM in sees none and keeps
 * CHROMATIN_INTERIOR_KEEP, linear between. A box sum, one running pass per axis (~65 ms for a 12 µm
 * nucleus, once at load), where a true distance transform cost ~2 s in JS. */
export function buildRimKeep(mask: NucleusMask): Uint8Array {
  const [nx, ny, nz] = mask.dims;
  const reach = Math.max(1, Math.round(CHROMATIN_RIM_UM / mask.voxelUm));
  let sum = new Float32Array(mask.data.length);
  for (let i = 0; i < sum.length; i++) sum[i] = mask.data[i]! < EMPTY_BELOW ? 1 : 0;
  let next = new Float32Array(sum.length);
  const line = new Float32Array(Math.max(nx, ny, nz) + 1);
  let fill = 1;
  for (const [count, stride, across] of [
    [nx, 1, [ny, nx, nz, nx * ny]],
    [ny, nx, [nx, 1, nz, nx * ny]],
    [nz, nx * ny, [nx, 1, ny, nx]],
  ] as const) {
    for (let b = 0; b < across[2]; b++) {
      for (let a = 0; a < across[0]; a++) {
        const first = a * across[1] + b * across[3];
        // Running total along the line; past either end counts as empty (outside the nucleus).
        for (let i = 0; i < count; i++) line[i + 1] = line[i]! + sum[first + i * stride]!;
        for (let i = 0; i < count; i++) {
          const lo = i - reach;
          const hi = i + reach + 1;
          const inside = line[Math.min(count, hi)]! - line[Math.max(0, lo)]!;
          next[first + i * stride] = inside + fill * (Math.max(0, -lo) + Math.max(0, hi - count));
        }
      }
    }
    [sum, next] = [next, sum];
    fill *= 2 * reach + 1;
  }
  const toRim = 2 / (2 * reach + 1) ** 3;
  const keep = new Uint8Array(sum.length);
  for (let i = 0; i < sum.length; i++) {
    const rim = Math.min(1, sum[i]! * toRim);
    keep[i] = Math.round(255 * (CHROMATIN_INTERIOR_KEEP + (1 - CHROMATIN_INTERIOR_KEEP) * rim));
  }
  return keep;
}

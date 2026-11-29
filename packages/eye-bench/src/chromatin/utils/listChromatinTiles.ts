import type { ChromatinTiles } from '../../../@types/chromatin/ChromatinTiles';
import type { NucleusMask } from '../../../@types/chromatin/NucleusMask';

const TURNS = 24;

/** A fixed turn per tile from its corner (an integer hash), so the same nucleus always tiles the
 * same way and a neighbour shares a tile's turn only by a 1-in-24 chance. */
const turnOf = (i: number, j: number, k: number): number =>
  (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 0;

/** Every tile of side `tileUm`, on a lattice through the cell's origin, that holds an inside voxel
 * of `mask`; the rest of the nucleus box never draws. */
export function listChromatinTiles(mask: NucleusMask, tileUm: number): ChromatinTiles {
  const { originUm: o, voxelUm: v, dims, data } = mask;
  const [nx, ny] = dims;
  const found = new Set<string>();
  const corners: number[] = [];
  for (let at = 0; at < data.length; at++) {
    if (data[at] === 0) continue;
    const voxel = [at % nx, Math.floor(at / nx) % ny, Math.floor(at / (nx * ny))];
    const tile = voxel.map((n, axis) => Math.floor((o[axis]! + (n + 0.5) * v) / tileUm));
    const key = tile.join(',');
    if (found.has(key)) continue;
    found.add(key);
    corners.push(...tile);
  }
  const turns = new Uint8Array(corners.length / 3);
  turns.forEach((_, t) => {
    turns[t] = turnOf(corners[3 * t]!, corners[3 * t + 1]!, corners[3 * t + 2]!) % TURNS;
  });
  return { corners: Int32Array.from(corners), turns };
}

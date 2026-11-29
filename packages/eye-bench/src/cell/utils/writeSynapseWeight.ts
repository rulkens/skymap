import {
  SYNAPSE_PATCH_RADIUS_UM,
  TONE_BYTES_PER_VERTEX,
  TONE_SNORM_MAX,
} from '../data/cellTone.constants';

// Points are binned on a lattice this many radii wide, each into every cell its patch overlaps,
// so a vertex reads its own cell's list only: one lookup instead of every point.
const CELL_RADII = 4;
const KEY_SPAN = 4096;
const keyOf = (x: number, y: number, z: number): number =>
  ((x + KEY_SPAN / 2) * KEY_SPAN + (y + KEY_SPAN / 2)) * KEY_SPAN + (z + KEY_SPAN / 2);

/** Each vertex's nearness to the nearest synapse point (`points`, xyz µm) into `out`'s fourth
 * channel: TONE_SNORM_MAX on the point, falling smoothly to 0 at SYNAPSE_PATCH_RADIUS_UM. The
 * shader interpolates it across triangles, so a patch is soft at any mesh density. */
export function writeSynapseWeight(
  out: Int8Array,
  positions: Float32Array,
  points: Float32Array,
): void {
  const radius = SYNAPSE_PATCH_RADIUS_UM;
  const cellUm = CELL_RADII * radius;
  const bins = new Map<number, number[]>();
  for (let p = 0; p < points.length; p += 3) {
    const low = [0, 1, 2].map((axis) => Math.floor((points[p + axis]! - radius) / cellUm));
    const high = [0, 1, 2].map((axis) => Math.floor((points[p + axis]! + radius) / cellUm));
    for (let x = low[0]!; x <= high[0]!; x++) {
      for (let y = low[1]!; y <= high[1]!; y++) {
        for (let z = low[2]!; z <= high[2]!; z++) {
          const key = keyOf(x, y, z);
          const bin = bins.get(key) ?? [];
          bin.push(p);
          bins.set(key, bin);
        }
      }
    }
  }
  for (let v = 0; v < positions.length / 3; v++) {
    const x = positions[v * 3]!;
    const y = positions[v * 3 + 1]!;
    const z = positions[v * 3 + 2]!;
    const bin = bins.get(
      keyOf(Math.floor(x / cellUm), Math.floor(y / cellUm), Math.floor(z / cellUm)),
    );
    if (bin === undefined) continue;
    let nearest2 = radius * radius;
    for (const p of bin) {
      const d2 = (x - points[p]!) ** 2 + (y - points[p + 1]!) ** 2 + (z - points[p + 2]!) ** 2;
      if (d2 < nearest2) nearest2 = d2;
    }
    const t = 1 - Math.sqrt(nearest2) / radius;
    out[v * TONE_BYTES_PER_VERTEX + 3] = Math.round(t * t * (3 - 2 * t) * TONE_SNORM_MAX);
  }
}

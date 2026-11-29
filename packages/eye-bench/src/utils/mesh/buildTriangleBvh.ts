import type { TriangleBvh } from '../../../@types/mesh/TriangleBvh';

/** Triangles a leaf holds at most. */
const LEAF_TRIANGLES = 8;
/** Morton cells per axis, 10 bits; a key packs the code over the triangle id inside f64's 53 bits. */
const CELLS = 1023;
const ID_SPAN = 2 ** 21;

/** Spreads the low 10 bits of `v` to every third bit. */
const spread = (v: number): number => {
  let x = v & 0x3ff;
  x = (x | (x << 16)) & 0x30000ff;
  x = (x | (x << 8)) & 0x300f00f;
  x = (x | (x << 4)) & 0x30c30c3;
  return (x | (x << 2)) & 0x9249249;
};

/**
 * A tree over a mesh's triangles, built once at load: the triangles sorted along a Morton curve
 * of their centroids, then split in halves down to LEAF_TRIANGLES, each node boxing its
 * triangles' vertices. A midpoint split of a curve-sorted list is not a surface-area tree, but it
 * builds in one sort and a sight line still visits only a few dozen nodes.
 */
export function buildTriangleBvh(positions: Float32Array, indices: Uint32Array): TriangleBvh {
  const count = Math.floor(indices.length / 3);
  if (count >= ID_SPAN) throw new Error(`buildTriangleBvh: ${count} triangles, at most ${ID_SPAN}`);
  const p = positions;
  // Centroids times 3 (the sum of the corners): the scale drops out of the quantisation.
  const sums = new Float32Array(3 * count);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < count; t++) {
    const a = 3 * indices[3 * t]!;
    const b = 3 * indices[3 * t + 1]!;
    const c = 3 * indices[3 * t + 2]!;
    for (let k = 0; k < 3; k++) {
      const s = p[a + k]! + p[b + k]! + p[c + k]!;
      sums[3 * t + k] = s;
      if (s < lo[k]!) lo[k] = s;
      if (s > hi[k]!) hi[k] = s;
    }
  }
  const scale = lo.map((l, k) => CELLS / (hi[k]! - l || 1));
  const keys = new Float64Array(count);
  for (let t = 0; t < count; t++) {
    const x = spread(Math.round((sums[3 * t]! - lo[0]!) * scale[0]!));
    const y = spread(Math.round((sums[3 * t + 1]! - lo[1]!) * scale[1]!));
    const z = spread(Math.round((sums[3 * t + 2]! - lo[2]!) * scale[2]!));
    keys[t] = ((x | (y << 1) | (z << 2)) >>> 0) * ID_SPAN + t;
  }
  keys.sort();
  const order = new Uint32Array(count);
  for (let s = 0; s < count; s++) order[s] = keys[s]! % ID_SPAN;

  const capacity = 4 * Math.ceil(count / LEAF_TRIANGLES) + 2;
  const bounds = new Float32Array(6 * capacity);
  const meta = new Uint32Array(2 * capacity);
  let nodes = 0;
  const build = (first: number, end: number): number => {
    const node = nodes++;
    const b = 6 * node;
    if (end - first <= LEAF_TRIANGLES) {
      meta[2 * node] = first;
      meta[2 * node + 1] = end - first;
      bounds.fill(Infinity, b, b + 3);
      bounds.fill(-Infinity, b + 3, b + 6);
      for (let s = first; s < end; s++) {
        for (let corner = 0; corner < 3; corner++) {
          const v = 3 * indices[3 * order[s]! + corner]!;
          for (let k = 0; k < 3; k++) {
            if (p[v + k]! < bounds[b + k]!) bounds[b + k] = p[v + k]!;
            if (p[v + k]! > bounds[b + 3 + k]!) bounds[b + 3 + k] = p[v + k]!;
          }
        }
      }
      return node;
    }
    const mid = (first + end) >> 1;
    const left = 6 * build(first, mid);
    const right = build(mid, end);
    meta[2 * node] = right;
    for (let k = 0; k < 3; k++) {
      bounds[b + k] = Math.min(bounds[left + k]!, bounds[6 * right + k]!);
      bounds[b + 3 + k] = Math.max(bounds[left + 3 + k]!, bounds[6 * right + 3 + k]!);
    }
    return node;
  };
  if (count > 0) build(0, count);
  return {
    positions,
    indices,
    order,
    bounds: bounds.subarray(0, 6 * nodes),
    meta: meta.subarray(0, 2 * nodes),
  };
}

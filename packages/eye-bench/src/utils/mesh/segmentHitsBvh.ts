import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../shared/src/@types/math/Vec4';
import type { TriangleBvh } from '../../../@types/mesh/TriangleBvh';

/** Deep enough for any tree `buildTriangleBvh` makes (its depth is log2 of the leaves). */
const stack = new Uint32Array(64);

/**
 * Whether the segment `from` to `to` crosses a triangle of `bvh` before `endGap` (in the mesh's
 * unit) short of `to`, so an anchor on the mesh is not hidden by the triangles round it. A hit on
 * the side `cut` removes (`n·p > w`, all zero for no cut) does not count: the renderer drops it.
 * Per frame, so it allocates nothing.
 */
export function segmentHitsBvh(
  bvh: TriangleBvh,
  from: Readonly<Vec3>,
  to: Readonly<Vec3>,
  endGap: number,
  cut: Readonly<Vec4>,
): boolean {
  const { positions: p, indices, order, bounds, meta } = bvh;
  if (meta.length === 0) return false;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dy, dz);
  if (length <= endGap) return false;
  const tEnd = 1 - endGap / length;
  const ix = 1 / dx;
  const iy = 1 / dy;
  const iz = 1 / dz;
  let top = 0;
  stack[top++] = 0;
  while (top > 0) {
    const node = stack[--top]!;
    const b = 6 * node;
    // Slab test of the box against t in [0, tEnd]; a zero component gives ±Infinity, which holds.
    let t0 = 0;
    let t1 = tEnd;
    let a = (bounds[b]! - from[0]) * ix;
    let c = (bounds[b + 3]! - from[0]) * ix;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    a = (bounds[b + 1]! - from[1]) * iy;
    c = (bounds[b + 4]! - from[1]) * iy;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    a = (bounds[b + 2]! - from[2]) * iz;
    c = (bounds[b + 5]! - from[2]) * iz;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (!(t0 <= t1)) continue;
    const leafCount = meta[2 * node + 1]!;
    if (leafCount === 0) {
      stack[top++] = meta[2 * node]!;
      stack[top++] = node + 1;
      continue;
    }
    const first = meta[2 * node]!;
    for (let s = first; s < first + leafCount; s++) {
      const tri = 3 * order[s]!;
      const i0 = 3 * indices[tri]!;
      const i1 = 3 * indices[tri + 1]!;
      const i2 = 3 * indices[tri + 2]!;
      // Möller–Trumbore.
      const e1x = p[i1]! - p[i0]!;
      const e1y = p[i1 + 1]! - p[i0 + 1]!;
      const e1z = p[i1 + 2]! - p[i0 + 2]!;
      const e2x = p[i2]! - p[i0]!;
      const e2y = p[i2 + 1]! - p[i0 + 1]!;
      const e2z = p[i2 + 2]! - p[i0 + 2]!;
      const qx = dy * e2z - dz * e2y;
      const qy = dz * e2x - dx * e2z;
      const qz = dx * e2y - dy * e2x;
      const det = e1x * qx + e1y * qy + e1z * qz;
      if (det === 0) continue;
      const sx = from[0] - p[i0]!;
      const sy = from[1] - p[i0 + 1]!;
      const sz = from[2] - p[i0 + 2]!;
      const u = (sx * qx + sy * qy + sz * qz) / det;
      if (u < 0 || u > 1) continue;
      const rx = sy * e1z - sz * e1y;
      const ry = sz * e1x - sx * e1z;
      const rz = sx * e1y - sy * e1x;
      const v = (dx * rx + dy * ry + dz * rz) / det;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * rx + e2y * ry + e2z * rz) / det;
      if (t <= 0 || t >= tEnd) continue;
      const hx = from[0] + t * dx;
      const hy = from[1] + t * dy;
      const hz = from[2] + t * dz;
      if (cut[0] * hx + cut[1] * hy + cut[2] * hz > cut[3]) continue;
      return true;
    }
  }
  return false;
}

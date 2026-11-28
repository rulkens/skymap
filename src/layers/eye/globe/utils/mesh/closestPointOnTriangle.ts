import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** The point of the triangle whose corners start at floats `a`, `b` and `c` of `positions`
 * nearest `p`, as barycentric weights of a, b and c written into `weights` (Ericson, Real-Time
 * Collision Detection §5.1.5: the Voronoi region of a vertex, then an edge, then the face).
 * Allocation-free: a mesh query runs it thousands of times. */
export function closestPointOnTriangle(
  p: Vec3,
  positions: Float32Array,
  a: number,
  b: number,
  c: number,
  weights: Vec3,
): Vec3 {
  const [ax, ay, az] = [positions[a]!, positions[a + 1]!, positions[a + 2]!];
  const [abx, aby, abz] = [positions[b]! - ax, positions[b + 1]! - ay, positions[b + 2]! - az];
  const [acx, acy, acz] = [positions[c]! - ax, positions[c + 1]! - ay, positions[c + 2]! - az];
  const set = (wa: number, wb: number, wc: number): Vec3 => {
    weights[0] = wa;
    weights[1] = wb;
    weights[2] = wc;
    return weights;
  };
  const [apx, apy, apz] = [p[0] - ax, p[1] - ay, p[2] - az];
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return set(1, 0, 0);
  const [bpx, bpy, bpz] = [apx - abx, apy - aby, apz - abz];
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return set(0, 1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const t = d1 / (d1 - d3);
    return set(1 - t, t, 0);
  }
  const [cpx, cpy, cpz] = [apx - acx, apy - acy, apz - acz];
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return set(0, 0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const t = d2 / (d2 - d6);
    return set(1 - t, 0, t);
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const t = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return set(0, 1 - t, t);
  }
  const denom = 1 / (va + vb + vc);
  return set(1 - (vb + vc) * denom, vb * denom, vc * denom);
}

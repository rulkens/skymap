import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { NucleusMask } from '../../../@types/chromatin/NucleusMask';

const INSIDE = 255;

/** Marks every voxel whose centre a closed mesh holds: a ray along +x from each (y, z) voxel centre
 * crosses the mesh's triangles, and the voxels between the 1st and 2nd, 3rd and 4th crossing are in.
 * A column with an odd count (a ray through an edge) drops its last crossing. */
function fill(mesh: EyeMeshPart, mask: NucleusMask, value: number): void {
  const { originUm: o, voxelUm: v, dims, data } = mask;
  const [nx, ny, nz] = dims;
  const hits: number[][] = Array.from({ length: ny * nz }, () => []);
  const p = mesh.positions;
  const ix = mesh.indices;
  for (let t = 0; t < ix.length; t += 3) {
    const a = 3 * ix[t]!;
    const b = 3 * ix[t + 1]!;
    const c = 3 * ix[t + 2]!;
    const ys = [p[a + 1]!, p[b + 1]!, p[c + 1]!];
    const zs = [p[a + 2]!, p[b + 2]!, p[c + 2]!];
    const j0 = Math.max(0, Math.ceil((Math.min(...ys) - o[1]) / v - 0.5));
    const j1 = Math.min(ny - 1, Math.floor((Math.max(...ys) - o[1]) / v - 0.5));
    const k0 = Math.max(0, Math.ceil((Math.min(...zs) - o[2]) / v - 0.5));
    const k1 = Math.min(nz - 1, Math.floor((Math.max(...zs) - o[2]) / v - 0.5));
    for (let k = k0; k <= k1; k++) {
      const z = o[2] + (k + 0.5) * v;
      for (let j = j0; j <= j1; j++) {
        const y = o[1] + (j + 0.5) * v;
        // Edge functions of the triangle projected on (y, z): one sign throughout means inside.
        const w0 = (ys[1]! - y) * (zs[2]! - z) - (ys[2]! - y) * (zs[1]! - z);
        const w1 = (ys[2]! - y) * (zs[0]! - z) - (ys[0]! - y) * (zs[2]! - z);
        const w2 = (ys[0]! - y) * (zs[1]! - z) - (ys[1]! - y) * (zs[0]! - z);
        if (!((w0 > 0 && w1 > 0 && w2 > 0) || (w0 < 0 && w1 < 0 && w2 < 0))) continue;
        const sum = w0 + w1 + w2;
        hits[j + ny * k]!.push((w0 * p[a]! + w1 * p[b]! + w2 * p[c]!) / sum);
      }
    }
  }
  hits.forEach((xs, column) => {
    xs.sort((m, n) => m - n);
    for (let h = 0; h + 1 < xs.length; h += 2) {
      const i0 = Math.max(0, Math.ceil((xs[h]! - o[0]) / v - 0.5));
      const i1 = Math.min(nx - 1, Math.floor((xs[h + 1]! - o[0]) / v - 0.5));
      data.fill(value, column * nx + i0, column * nx + i1 + 1);
    }
  });
}

/** The chromatin's room in a nucleus: inside `envelope`, outside `hole` (the nucleolus), at
 * `voxelUm`, over the envelope's bounds plus one blank voxel each side, so a linear sample fades
 * to zero at the envelope rather than clamping. Both meshes closed, in the same µm. */
export function buildNucleusMask(
  envelope: EyeMeshPart,
  hole: EyeMeshPart | undefined,
  voxelUm: number,
): NucleusMask {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < envelope.positions.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, envelope.positions[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, envelope.positions[i]!);
  }
  const originUm = lo.map((value) => value - voxelUm) as [number, number, number];
  const dims = hi.map((value, axis) => Math.ceil((value - lo[axis]!) / voxelUm) + 2) as [
    number,
    number,
    number,
  ];
  const mask = { originUm, voxelUm, dims, data: new Uint8Array(dims[0] * dims[1] * dims[2]) };
  fill(envelope, mask, INSIDE);
  if (hole !== undefined) fill(hole, mask, 0);
  return mask;
}

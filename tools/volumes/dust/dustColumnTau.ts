import { DUST_COLUMN_STEP_PC } from './data/dustColumnStepPc';
import { ZGR23_TO_AV } from './data/zgr23ToAv';
import { VOLUME_BRICK_EDGE as E } from '../../../src/data/volume/volumeBrickEdge';
import type { DustBricks } from '../../@types/volumes/DustBricks';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** τ_V (= A_V, mag) of the in-box column from the Sun to `posGalPc` (galactic pc), or out to the
 *  box exit when the point lies beyond it. Each sample is the GPU's on the r8unorm texture:
 *  trilinear over the codes, edge clamped, decoded after filtering, so the bake matches the march.
 *  Scalar on purpose: the build calls it once per star, millions of times. */
export function dustColumnTau(dust: DustBricks, posGalPc: Readonly<Vec3>): number {
  const { boxLoPc, voxelPc, dims, grid, bricks } = dust;
  const length = Math.hypot(posGalPc[0], posGalPc[1], posGalPc[2]);
  let end = length;
  for (let a = 0; a < 3; a++) {
    const d = posGalPc[a]! / length;
    const face = d > 0 ? boxLoPc[a]! + dims[a]! * voxelPc : boxLoPc[a]!;
    if (d !== 0) end = Math.min(end, face / d);
  }
  const steps = Math.ceil(end / DUST_COLUMN_STEP_PC);
  if (!(steps > 0)) return 0;

  // Per axis and voxel index: its brick's share of the brick id, and its share of the offset in
  // the brick (both x fastest), so a texel is bricks[bx + by + bz][ox + oy + oz].
  const axis = (a: number, idStride: number, offStride: number) => {
    const id = new Int32Array(dims[a]!);
    const off = new Int32Array(dims[a]!);
    for (let v = 0; v < dims[a]!; v++) {
      id[v] = Math.floor(v / E) * idStride;
      off[v] = (v % E) * offStride;
    }
    return [id, off] as const;
  };
  const [bx, ox] = axis(0, 1, 1);
  const [by, oy] = axis(1, grid[0], E);
  const [bz, oz] = axis(2, grid[0] * grid[1], E * E);

  // Voxel-space ray: texel centres sit at lo + (i + 0.5)·voxel, hence the −0.5.
  const [nx, ny, nz] = dims;
  const [ux0, uy0, uz0] = boxLoPc.map((lo) => -lo / voxelPc - 0.5) as Vec3;
  const [dux, duy, duz] = posGalPc.map((p) => p / length / voxelPc) as Vec3;
  const ds = end / steps;
  let column = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * ds;
    // Clamping u to [0, n − 1] is clamp-to-edge; i0 ≤ n − 2 keeps i0 + 1 inside at f = 1.
    const ux = Math.min(Math.max(ux0 + dux * t, 0), nx - 1);
    const uy = Math.min(Math.max(uy0 + duy * t, 0), ny - 1);
    const uz = Math.min(Math.max(uz0 + duz * t, 0), nz - 1);
    const x = Math.min(ux | 0, nx - 2);
    const y = Math.min(uy | 0, ny - 2);
    const z = Math.min(uz | 0, nz - 2);
    const fx = ux - x;
    const fy = uy - y;
    const fz = uz - z;
    // The x pair's brick-id and offset parts, then one x-lerp per (y, z) corner. Written out, not
    // a closure: one per step costs ~7x here.
    const b0 = bx[x]!;
    const b1 = bx[x + 1]!;
    const p0 = ox[x]!;
    const p1 = ox[x + 1]!;
    let b = by[y]! + bz[z]!;
    let o = oy[y]! + oz[z]!;
    let a = bricks[b0 + b]![p0 + o]!;
    const c00 = a + (bricks[b1 + b]![p1 + o]! - a) * fx;
    b = by[y + 1]! + bz[z]!;
    o = oy[y + 1]! + oz[z]!;
    a = bricks[b0 + b]![p0 + o]!;
    const c10 = a + (bricks[b1 + b]![p1 + o]! - a) * fx;
    b = by[y]! + bz[z + 1]!;
    o = oy[y]! + oz[z + 1]!;
    a = bricks[b0 + b]![p0 + o]!;
    const c01 = a + (bricks[b1 + b]![p1 + o]! - a) * fx;
    b = by[y + 1]! + bz[z + 1]!;
    o = oy[y + 1]! + oz[z + 1]!;
    a = bricks[b0 + b]![p0 + o]!;
    const c11 = a + (bricks[b1 + b]![p1 + o]! - a) * fx;
    const c0 = c00 + (c10 - c00) * fy;
    const c = c0 + (c01 + (c11 - c01) * fy - c0) * fz;
    column += c * c * c;
  }
  // Cube-root codes (readDustBricks checks the sidecar): ρ = codeTop · (c / 255)³.
  return ((column * dust.codeTop) / 255 ** 3) * ds * ZGR23_TO_AV;
}

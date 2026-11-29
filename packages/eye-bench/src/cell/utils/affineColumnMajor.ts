import type { AffineRows } from '../../../@types/cell/AffineRows';

/** An affine map's rows as the column-major 4 × 4 that WGSL and wgpu-matrix take. */
export function affineColumnMajor([x, y, z]: AffineRows): number[] {
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1];
}

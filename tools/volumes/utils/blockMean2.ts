import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** Mean of each 2x2x2 block of a C-order grid (x slowest); every dim must be even. */
export function blockMean2(src: Float32Array, dims: Vec3): { data: Float32Array; dims: Vec3 } {
  const [nx, ny, nz] = dims;
  if (nx % 2 || ny % 2 || nz % 2) {
    throw new Error(`blockMean2: dims ${dims.join('x')} are not even`);
  }
  const [hx, hy, hz] = [nx / 2, ny / 2, nz / 2];
  const data = new Float32Array(hx * hy * hz);
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) {
      const row = (x * ny + y) * nz;
      const out = ((x >> 1) * hy + (y >> 1)) * hz;
      for (let z = 0; z < nz; z++) data[out + (z >> 1)]! += src[row + z]!;
    }
  }
  for (let i = 0; i < data.length; i++) data[i]! /= 8;
  return { data, dims: [hx, hy, hz] };
}

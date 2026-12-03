import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/**
 * Copies the x-rows `slab` holds (rows x0.. of a `srcDims` C-order grid, x slowest, z fastest)
 * into the larger `dst` grid at offset `lowPad`. A slab is whole rows so a big file can be fed
 * in pieces; `dst` outside the copied box is left as it was.
 */
export function padSlabInto(
  dst: Float32Array,
  dstDims: Vec3,
  slab: Float32Array,
  srcDims: Vec3,
  lowPad: Vec3,
  x0: number,
): void {
  const [, ny, nz] = srcDims;
  const rows = slab.length / (ny * nz);
  for (let x = 0; x < rows; x++) {
    for (let y = 0; y < ny; y++) {
      const from = (x * ny + y) * nz;
      const to = ((x0 + x + lowPad[0]) * dstDims[1] + y + lowPad[1]) * dstDims[2] + lowPad[2];
      dst.set(slab.subarray(from, from + nz), to);
    }
  }
}

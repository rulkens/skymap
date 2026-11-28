import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** The next mip of an x-fastest float volume: the mean of each 2x2x2 box, dims floored. */
export function halveOctVolume(
  values: Float32Array,
  dims: Vec3,
): { values: Float32Array; dims: Vec3 } {
  const [w, h] = dims;
  const half: Vec3 = [dims[0] >> 1, dims[1] >> 1, dims[2] >> 1];
  const out = new Float32Array(half[0] * half[1] * half[2]);
  for (let z = 0; z < half[2]; z++) {
    for (let y = 0; y < half[1]; y++) {
      for (let x = 0; x < half[0]; x++) {
        let sum = 0;
        for (let k = 0; k < 8; k++) {
          sum +=
            values[(2 * z + (k >> 2)) * w * h + (2 * y + ((k >> 1) & 1)) * w + 2 * x + (k & 1)]!;
        }
        out[z * half[0] * half[1] + y * half[0] + x] = sum / 8;
      }
    }
  }
  return { values: out, dims: half };
}

import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** Each z-slice of an r8 volume grown to `copyDims` in x and y by repeating its last column and
 *  row: the encoder fills the partial blocks from these, so a filtered edge sample stays true. */
export function padSlicesToBlocks(r8: Uint8Array, dims: Vec3, copyDims: Vec3): Uint8Array {
  const [w, h, d] = dims;
  const [pw, ph] = copyDims;
  const out = new Uint8Array(pw * ph * d);
  for (let z = 0; z < d; z++) {
    for (let y = 0; y < ph; y++) {
      const src = z * w * h + Math.min(y, h - 1) * w;
      for (let x = 0; x < pw; x++) out[z * pw * ph + y * pw + x] = r8[src + Math.min(x, w - 1)]!;
    }
  }
  return out;
}

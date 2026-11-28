import { linearToSrgbByte } from '../../../src/utils/color/linearToSrgbByte';
import { srgbToLinear } from '../../../src/utils/color/srgbToLinear';

const LINEAR_OF_BYTE = Float64Array.from({ length: 256 }, (_, byte) => srgbToLinear(byte / 255));

/**
 * The retina material (RGBA8, `size`² straight alpha) at half size by 2x2 means: RGB is sRGB-coded
 * albedo, so it is averaged in linear light (a byte mean darkens every edge); alpha is the
 * vessels' optical depth, data, averaged as is and never multiplied into RGB.
 */
export function halveRetinaMaterial(rgba: Uint8Array, size: number): Buffer {
  const half = size / 2;
  const out = Buffer.alloc(half * half * 4);
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const taps = [0, 1, size, size + 1].map((step) => (2 * y * size + 2 * x + step) * 4);
      const to = (y * half + x) * 4;
      for (let c = 0; c < 3; c++) {
        const mean = taps.reduce((sum, at) => sum + LINEAR_OF_BYTE[rgba[at + c]!]!, 0) / 4;
        out[to + c] = linearToSrgbByte(mean);
      }
      out[to + 3] = Math.round(taps.reduce((sum, at) => sum + rgba[at + 3]!, 0) / 4);
    }
  }
  return out;
}

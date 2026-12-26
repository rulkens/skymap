import type { SchwarzschildDeflectionLut } from '../@types/SchwarzschildDeflectionLut';
import { CAPTURE_SENTINEL_RAD } from '../data/blackHoleLensingLut.constants';

/**
 * `lut` as the N×1 `r32float` texels of its texture. LANDMINE: captured samples are IEEE
 * `Infinity`, which a fast-math compiler need not preserve, so they become `CAPTURE_SENTINEL_RAD`
 * and the fragment threshold-tests instead. The texture is 2d, not 1d: `textureSampleLevel` has no
 * 1D overload and WebKit rejects the `texture_1d` Chrome accepts.
 */
export function blackHoleLensingLutTexels(lut: SchwarzschildDeflectionLut): Float32Array {
  return Float32Array.from(lut.samples, (s) => (Number.isFinite(s) ? s : CAPTURE_SENTINEL_RAD));
}

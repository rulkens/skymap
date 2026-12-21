import { blackHoleLensingLutTexels } from '../utils/blackHoleLensingLutTexels';
import { buildSchwarzschildDeflectionLut } from '../utils/buildSchwarzschildDeflectionLut';

/**
 * Task for the deflection LUT: the quadrature costs 6 ms cold on a Mac and several times that on
 * a phone. Returns the texture's `r32float` texels, ready to upload.
 */
export function deflectionLut(sampleCount: number): Float32Array {
  return blackHoleLensingLutTexels(buildSchwarzschildDeflectionLut(sampleCount));
}

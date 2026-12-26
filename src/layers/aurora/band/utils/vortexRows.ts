import { BAND_MAX_VORTICES } from '../data/auroraBand.constants';

/** `BandSeed.vortices` as the `BAND_MAX_VORTICES` rows a shader's array takes, zeros past the last. */
export function vortexRows(vortices: Float32Array): Float32Array[] {
  const padded = new Float32Array(BAND_MAX_VORTICES * 4);
  padded.set(vortices);
  return Array.from({ length: BAND_MAX_VORTICES }, (_, row) =>
    padded.subarray(row * 4, row * 4 + 4),
  );
}

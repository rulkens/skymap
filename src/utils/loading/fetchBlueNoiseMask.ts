/** fetchBlueNoiseMask — the blue-noise mask's bytes, shared by every Layer that binds the mask. */

import { fetchWithProgress } from '../../../packages/shared/src/services/loading/fetchWithProgress';
import { BLUE_NOISE_MASK_URL } from '../../data/volume/blueNoiseMask';

export async function fetchBlueNoiseMask(
  expectedBytes: number,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
): Promise<ArrayBuffer> {
  const bytes = await fetchWithProgress(BLUE_NOISE_MASK_URL, signal, onProgress);
  // A 200 can be the SPA fallback's HTML.
  if (bytes.byteLength !== expectedBytes) {
    throw new Error(`${BLUE_NOISE_MASK_URL}: ${bytes.byteLength} bytes, expected ${expectedBytes}`);
  }
  return bytes;
}

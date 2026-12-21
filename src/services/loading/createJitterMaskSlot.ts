import type { AssetSlot } from '../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../packages/shared/src/services/loading/AssetSlot';
import { fetchWithProgress } from '../../../packages/shared/src/services/loading/fetchWithProgress';

const MASK_URL = '/lut/blueNoise.bin';

/**
 * A raymarch's blue-noise jitter mask (`public/lut/blueNoise.bin`, baked by
 * `tools/lut/buildBlueNoiseMask.ts`), written into the r8unorm texture the caller's renderer
 * already binds. Each Layer that marches mints its own slot and authors its own row for it, so
 * `name` must differ per Layer: load progress is keyed by slot name. A relative URL: the mask
 * rides the static shell, not the R2 manifest.
 */
export function createJitterMaskSlot(
  device: GPUDevice,
  texture: GPUTexture,
  name: string,
): AssetSlot<ArrayBuffer, void> {
  const { width, height } = texture;
  return createAssetSlot<ArrayBuffer, void>({
    name,
    fetch: async (_req, signal, onProgress) => {
      const bytes = await fetchWithProgress(MASK_URL, signal, onProgress);
      // A 200 can be the SPA fallback's HTML.
      if (bytes.byteLength !== width * height) {
        throw new Error(`${MASK_URL}: ${bytes.byteLength} bytes, expected ${width * height}`);
      }
      return bytes;
    },
    commit: async (bytes) => {
      device.queue.writeTexture({ texture }, bytes, { bytesPerRow: width }, [width, height]);
    },
  });
}

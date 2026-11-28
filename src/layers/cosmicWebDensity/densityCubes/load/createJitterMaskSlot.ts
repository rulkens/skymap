/**
 * createJitterMaskSlot — the march's blue-noise jitter mask (`public/lut/blueNoise.bin`, baked by
 * `tools/lut/buildBlueNoiseMask.ts`), written into the r8unorm texture the renderer already binds.
 */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { fetchBlueNoiseMask } from '../../../../utils/loading/fetchBlueNoiseMask';

export function createJitterMaskSlot(
  device: GPUDevice,
  texture: GPUTexture,
): AssetSlot<ArrayBuffer, void> {
  const { width, height } = texture;
  return createAssetSlot<ArrayBuffer, void>({
    name: 'jitter-mask',
    fetch: (_req, signal, onProgress) => fetchBlueNoiseMask(width * height, signal, onProgress),
    commit: async (bytes) => {
      device.queue.writeTexture({ texture }, bytes, { bytesPerRow: width }, [width, height]);
    },
  });
}

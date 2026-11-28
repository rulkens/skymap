/**
 * loadEyeDataMap — one of the eye's data maps (all four channels data, never colour: the muscles'
 * fine detail, the fovea's capillary net) as an rgba8unorm 2D texture with a full mip chain made
 * on the GPU, so its detail averages out rather than shimmers at distance. On any error, abort
 * included, the texture is destroyed.
 */

import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { generateMipChain, mipLevelCount } from '../../../../services/gpu/lib/generateMipChain';

const ignoreProgress = (): void => {};

export async function loadEyeDataMap(
  device: GPUDevice,
  file: string,
  label: string,
  signal: AbortSignal,
): Promise<GPUTexture> {
  const bytes = await fetchWithProgress(dataUrl(file), signal, ignoreProgress);
  // Data, not colour: no colour-space conversion, and no premultiply, alpha being data too.
  const bitmap = await createImageBitmap(new Blob([bytes]), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const { width, height } = bitmap;
  const texture = device.createTexture({
    label,
    size: [width, height],
    format: 'rgba8unorm',
    mipLevelCount: mipLevelCount(width, height),
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  try {
    signal.throwIfAborted();
    device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [width, height]);
    generateMipChain(device, texture);
    return texture;
  } catch (error) {
    texture.destroy();
    throw error;
  } finally {
    bitmap.close();
  }
}

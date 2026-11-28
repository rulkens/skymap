/**
 * loadMuscleDetail — the muscles' fine-detail map (`eye/muscle-detail.png`, all four channels data:
 * shaders/eye/muscleFragment.wesl) as one rgba8unorm 2D texture with a full mip chain made on the
 * GPU, so the fibres average out rather than shimmer at distance. On any error, abort included, the
 * texture is destroyed.
 */

import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { generateMipChain, mipLevelCount } from '../../../../services/gpu/lib/generateMipChain';
import { EYE_MUSCLE_DETAIL_FILE } from '../data/eyeAssetFiles.constants';

const ignoreProgress = (): void => {};

export async function loadMuscleDetail(
  device: GPUDevice,
  signal: AbortSignal,
): Promise<GPUTexture> {
  const bytes = await fetchWithProgress(dataUrl(EYE_MUSCLE_DETAIL_FILE), signal, ignoreProgress);
  // Data, not colour: no colour-space conversion, and no premultiply, alpha being the glint mask.
  const bitmap = await createImageBitmap(new Blob([bytes]), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const { width, height } = bitmap;
  const texture = device.createTexture({
    label: 'eye-muscle-detail',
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

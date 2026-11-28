/**
 * loadRetinaOctFlow — the retina OCT's capillary flow maps (`retina-oct.json` `flow`, R the
 * superficial plexus, G the deep) as one rg8unorm 2D texture with a full mip chain made on the GPU,
 * as the retina maps are. Its texels are the volume's x y voxels, so its size must be the volume's.
 * On any error, abort included, the texture is destroyed.
 */

import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { generateMipChain, mipLevelCount } from '../../../../services/gpu/lib/generateMipChain';
import type { EyeRetinaOct } from '../@types/retinaOct/EyeRetinaOct';
import { EYE_RETINA_OCT_FILE } from '../data/eyeAssetFiles.constants';

const ignoreProgress = (): void => {};

export async function loadRetinaOctFlow(
  device: GPUDevice,
  oct: EyeRetinaOct,
  signal: AbortSignal,
): Promise<GPUTexture> {
  const url = dataUrl(EYE_RETINA_OCT_FILE.replace(/[^/]+$/, oct.flow.file));
  const bytes = await fetchWithProgress(url, signal, ignoreProgress);
  // Data, not colour: no colour-space conversion, and alpha is 255, so no premultiply either way.
  const bitmap = await createImageBitmap(new Blob([bytes]), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const [width, height] = oct.volume.dims;
  if (bitmap.width !== width || bitmap.height !== height) {
    bitmap.close();
    throw new Error(
      `retina OCT: ${url} is ${bitmap.width}x${bitmap.height}, not ${width}x${height}`,
    );
  }
  const texture = device.createTexture({
    label: 'eye-retina-oct-flow',
    size: [width, height],
    format: 'rg8unorm',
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

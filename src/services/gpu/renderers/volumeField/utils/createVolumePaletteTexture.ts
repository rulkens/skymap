import { PALETTE_LUT_SIZE } from '../../../../../../packages/shared/src/data/volume/scalarFieldPalettes';
import { textureSpec } from '../../../resources/textureSpec';
import { createTextureResource } from '../../../resources/createTextureResource';

/**
 * N x 1 2D, not texture_1d: WGSL has no 1D textureSampleLevel overload, and the explicit-LOD
 * palette lookup must compile on iOS WebKit too. Rewritten in place on a palette change, so a
 * bind group's view stays valid.
 */
export function createVolumePaletteTexture(device: GPUDevice): GPUTexture {
  return createTextureResource(
    device,
    textureSpec('scalarVolume-palette', {
      size: { width: PALETTE_LUT_SIZE, height: 1, depthOrArrayLayers: 1 },
      format: 'rgba8unorm',
      dimension: '2d',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }),
  );
}

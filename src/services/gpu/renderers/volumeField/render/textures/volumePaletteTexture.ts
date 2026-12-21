import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { PALETTE_LUT_SIZE } from '../../../../../../../packages/shared/src/data/volume/scalarFieldPalettes';
import { textureSpec } from '../../../../resources/textureSpec';

/**
 * One palette's colour ramp, as a strip the march looks colours up in by density.
 * @note A 2D strip, not `texture_1d`: WGSL has no 1D `textureSampleLevel`, and the explicit-LOD lookup must compile on iOS WebKit.
 */
export function volumePaletteTexture(paletteId: string): TextureSpec {
  return textureSpec(`scalarVolume-palette-${paletteId}`, {
    size: { width: PALETTE_LUT_SIZE, height: 1, depthOrArrayLayers: 1 },
    format: 'rgba8unorm',
    dimension: '2d',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
}

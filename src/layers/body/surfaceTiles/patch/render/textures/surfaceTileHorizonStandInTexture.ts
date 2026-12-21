import { textureSpec } from '../../../../../../services/gpu/resources/textureSpec';

/** A 1 x 1 byte-0 texture: the horizon atlas for a body with no horizon lane (every rect is then `NO_HORIZON_RECT`, so it is never read). */
export const SURFACE_TILE_HORIZON_STAND_IN = textureSpec('surface-tile-horizon-stand-in', {
  size: [1, 1, 1],
  format: 'rgba8unorm',
  usage: GPUTextureUsage.TEXTURE_BINDING,
});

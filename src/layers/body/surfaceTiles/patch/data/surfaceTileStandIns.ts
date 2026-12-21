import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';

/** A 1 x 1 byte-0 texture: the horizon atlas for a body with no horizon lane (every rect is then `NO_HORIZON_RECT`, so it is never read). */
export const SURFACE_TILE_HORIZON_STAND_IN = textureSpec('surface-tile-horizon-stand-in', {
  size: [1, 1, 1],
  format: 'rgba8unorm',
  usage: GPUTextureUsage.TEXTURE_BINDING,
});

/** Bound while no mesh renderer exists; the caster count is then 0, so it is never read. */
export const SURFACE_TILE_MESH_SHADOW_STAND_IN = textureSpec('surface-tile-mesh-shadow-stand-in', {
  size: [1, 1, 1],
  format: 'depth16unorm',
  usage: GPUTextureUsage.TEXTURE_BINDING,
});

import { textureSpec } from '../../../../../../services/gpu/resources/textureSpec';

/** Bound while no mesh renderer exists; the caster count is then 0, so it is never read. */
export const SURFACE_TILE_MESH_SHADOW_STAND_IN = textureSpec({
  size: [1, 1, 1],
  format: 'depth16unorm',
  usage: GPUTextureUsage.TEXTURE_BINDING,
});

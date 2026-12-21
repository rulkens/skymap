import { textureSpec } from '../../../../../../services/gpu/resources/textureSpec';
import { STAR_GRAIN_MIP_LEVELS, STAR_GRAIN_SIZE } from '../../data/starGrainVolume.constants';

/** The bake's unnormalised levels: the point field and its box-filtered chain, read back by the pack kernel. Only the bake touches it. */
export const STAR_GRAIN_LEVELS_TEXTURE = textureSpec({
  size: [STAR_GRAIN_SIZE, STAR_GRAIN_SIZE, STAR_GRAIN_SIZE],
  dimension: '3d',
  format: 'r32float',
  mipLevelCount: STAR_GRAIN_MIP_LEVELS,
  usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
});

import { textureSpec } from '../../../../../../services/gpu/resources/textureSpec';
import { STAR_GRAIN_MIP_LEVELS, STAR_GRAIN_SIZE } from '../../data/starGrainVolume.constants';

/**
 * The young stars' grain volume, sampled with its mip chain. r16float: a single grain is ~10x the
 * volume's mean at contrast 1 and more above it, and the fetch is this term's cost, so the texel is
 * as narrow as that range allows. No compute pass can write the format: the bake copies in.
 */
export const STAR_GRAIN_TEXTURE = textureSpec({
  size: [STAR_GRAIN_SIZE, STAR_GRAIN_SIZE, STAR_GRAIN_SIZE],
  dimension: '3d',
  format: 'r16float',
  mipLevelCount: STAR_GRAIN_MIP_LEVELS,
  usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
});

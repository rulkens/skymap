import type { SamplerSpec } from '../../../../../../@types/rendering/resources/SamplerSpec';

/** Linear, clamped: the atlas and the hi-res array both sample inside their tile, so a wrap would bleed the neighbour. */
export const TEXTURED_DISK_SAMPLER: SamplerSpec['descriptor'] = {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
};

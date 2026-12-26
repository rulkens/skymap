import { samplerSpec } from '../../../../resources/samplerSpec';

export const VOLUME_SAMPLER = samplerSpec('scalarVolume-volume-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
  addressModeW: 'clamp-to-edge',
});

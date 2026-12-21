import { samplerSpec } from '../../../../resources/samplerSpec';

// The region texture is toroidal (a brick's slot is its coordinates mod K), hence repeat.
export const VOLUME_REGION_SAMPLER = samplerSpec('scalarVolume-region-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  addressModeW: 'repeat',
});

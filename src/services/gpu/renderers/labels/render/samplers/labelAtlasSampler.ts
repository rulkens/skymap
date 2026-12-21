import { samplerSpec } from '../../../../resources/samplerSpec';

export const LABEL_ATLAS_SAMPLER = samplerSpec('label-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

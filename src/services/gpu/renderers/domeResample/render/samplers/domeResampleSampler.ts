import { samplerSpec } from '../../../../resources/samplerSpec';

export const DOME_RESAMPLE_SAMPLER = samplerSpec('domeResample-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

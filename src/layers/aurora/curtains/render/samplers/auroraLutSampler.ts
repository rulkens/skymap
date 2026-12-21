import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

export const AURORA_LUT_SAMPLER = samplerSpec('aurora-lut-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});

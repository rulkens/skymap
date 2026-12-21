import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// Longitude, the band's length and the strip's length wrap; everything else clamps.
export const AURORA_WRAP_SAMPLER = samplerSpec('aurora-wrap-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'repeat',
});

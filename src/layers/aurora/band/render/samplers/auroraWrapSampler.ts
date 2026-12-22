import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// u wraps (longitude, the band's tile, the pleat strip's length); everything else clamps.
export const AURORA_WRAP_SAMPLER = samplerSpec('aurora-wrap-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'repeat',
});

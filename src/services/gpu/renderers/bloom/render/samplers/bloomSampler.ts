import { samplerSpec } from '../../../../resources/samplerSpec';

// Linear filtering lands the kernels' sub-texel taps; the default clamp-to-edge is what the
// tent filter wants at the borders.
export const BLOOM_SAMPLER = samplerSpec('bloom-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});

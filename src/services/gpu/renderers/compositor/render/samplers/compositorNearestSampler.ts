import { samplerSpec } from '../../../../resources/samplerSpec';

// Source and destination are the same size, so the composite must stay a 1:1 copy.
export const COMPOSITOR_NEAREST_SAMPLER = samplerSpec('compositor-sampler', {
  magFilter: 'nearest',
  minFilter: 'nearest',
});

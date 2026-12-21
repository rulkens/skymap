import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// `clamp-to-edge` so the inner and outer edges don't wrap; no mip chain (a single row).
export const RING_MAP_SAMPLER = samplerSpec('ring-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

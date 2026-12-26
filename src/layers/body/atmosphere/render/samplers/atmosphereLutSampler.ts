import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// The LUT parametrisations assume clamped edges (no sub-uv edge correction).
export const ATMOSPHERE_LUT_SAMPLER = samplerSpec('atmosphere-lut-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

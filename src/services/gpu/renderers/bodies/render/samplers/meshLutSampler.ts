import { samplerSpec } from '../../../../resources/samplerSpec';

// Clamp-to-edge is load-bearing, not a default: the LUT is read at (NoV, roughness), and a
// wrapping sampler turns grazing NoV → 0 into the NoV = 1 column — a bright rim exactly where
// the Fresnel term should peak. The contact mask reads through the same sampler.
export const MESH_LUT_SAMPLER = samplerSpec('meshBody-lut-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

import { samplerSpec } from '../../../../../../services/gpu/resources/samplerSpec';

// Mirrors earth's whole-globe sampler: these views carry the base globe's mip chain.
export const SURFACE_TILE_BASE_SAMPLER = samplerSpec('surface-tile-base-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
  addressModeU: 'repeat',
  addressModeV: 'clamp-to-edge',
});

// Clamp only guards the ATLAS TEXTURE's edge; a rect's edge next to an unrelated slot is guarded
// by the fragment's half-texel uv clamp (surfaceLighting.wesl).
export const SURFACE_TILE_ATLAS_SAMPLER = samplerSpec('surface-tile-atlas-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});

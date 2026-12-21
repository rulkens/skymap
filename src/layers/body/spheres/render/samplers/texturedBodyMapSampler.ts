import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// `repeat` on u lets the mesh's duplicated seam column blend across the longitude wrap;
// `clamp-to-edge` on v avoids sampling past the poles.
export const TEXTURED_BODY_MAP_SAMPLER = samplerSpec('texturedBody-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
  addressModeU: 'repeat',
  addressModeV: 'clamp-to-edge',
});

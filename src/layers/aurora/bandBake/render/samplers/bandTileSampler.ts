import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// The tile is periodic along the band.
export const BAND_TILE_SAMPLER = samplerSpec('aurora-band-tile-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'repeat',
});

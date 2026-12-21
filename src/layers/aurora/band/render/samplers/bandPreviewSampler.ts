import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// The tile is periodic along the band.
export const BAND_PREVIEW_SAMPLER = samplerSpec('aurora-band-preview-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'repeat',
});

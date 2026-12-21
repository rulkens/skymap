import { samplerSpec } from '../../../../resources/samplerSpec';

// Linear is free hardware work that widens each tap to 2x2 texels, and it carries the
// magnification itself: a reduced-res texture sampled at full-res UVs needs no in-shader lerp.
export const UPSAMPLE_SAMPLER = samplerSpec('upsample-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});

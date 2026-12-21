import { samplerSpec } from '../../../../../../services/gpu/resources/samplerSpec';

/** `FIELD_VOLUME_SAMPLER` plus a linear mip filter: the grain's per-octave level is a fractional LOD. */
export const STAR_GRAIN_SAMPLER = samplerSpec('galaxy:starGrainSampler', {
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  addressModeW: 'repeat',
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
});

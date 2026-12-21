import { samplerSpec } from '../../../../../../services/gpu/resources/samplerSpec';

/** `repeat` lets each consumer tile a volume in world space with no manual wrap. */
export const FIELD_VOLUME_SAMPLER = samplerSpec('galaxy:fieldVolumeSampler', {
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  addressModeW: 'repeat',
  magFilter: 'linear',
  minFilter: 'linear',
});

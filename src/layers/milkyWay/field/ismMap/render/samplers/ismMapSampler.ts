import { samplerSpec } from '../../../../../../services/gpu/resources/samplerSpec';

/**
 * `repeat` in U (azimuth wraps at theta 0/2pi), `clamp-to-edge` in V (radius does not). Bilinear
 * is safe on the orientation texture because its two channels are the double-angle vector, not a
 * bare angle, which interpolates across the pi wrap without a false zero-crossing.
 */
export const ISM_MAP_SAMPLER = samplerSpec('galaxy:ismMapSampler', {
  addressModeU: 'repeat',
  addressModeV: 'clamp-to-edge',
  magFilter: 'linear',
  minFilter: 'linear',
});

import { buildSampledTrails } from './buildSampledTrails';

/**
 * Task for the trails of the sampled bodies: tessellating every track and cutting its planet
 * stays took ~50 ms on the first frame after boot, which is a dropped frame on a phone.
 */
export const sampledTrails = buildSampledTrails;

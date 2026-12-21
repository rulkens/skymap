import { MAX_ORBIT_OCCLUDERS } from '../../../data/bodies/orbitTrailConstants';

/**
 * The frame's occluder spheres, refilled each frame so the hot path allocates no GPU-bound buffer
 * (the renderer copies out of it on the same call): the packed array and one vec4 view per slot.
 */
export const OCCLUDER_SPHERE_BUFFERS = (() => {
  const spheresKm = new Float32Array(MAX_ORBIT_OCCLUDERS * 4);
  const slotsKm = Array.from({ length: MAX_ORBIT_OCCLUDERS }, (_, i) =>
    spheresKm.subarray(i * 4, i * 4 + 4),
  );
  return { spheresKm, slotsKm };
})();

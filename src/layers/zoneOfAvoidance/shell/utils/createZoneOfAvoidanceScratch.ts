import type { ZoneOfAvoidanceScratch } from '../@types/ZoneOfAvoidanceScratch';
import { ZONE_OF_AVOIDANCE_UNIFORMS } from '../data/zoneOfAvoidanceUniforms';

export function createZoneOfAvoidanceScratch(): ZoneOfAvoidanceScratch {
  const f32 = new Float32Array(ZONE_OF_AVOIDANCE_UNIFORMS.size / 4);
  return {
    f32,
    fwd: [0, 0, 0],
    rayAxis: [0, 0, 0],
    upRef: [0, 0, 0],
    basis: { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] },
  };
}

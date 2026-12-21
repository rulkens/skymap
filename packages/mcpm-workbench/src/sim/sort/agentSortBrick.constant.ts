import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

// Voxels per sort brick, x fastest: the probe tied 32x4x4 with 4³ for propagate time at an
// eighth of the buckets (2026-12-10). agentSort/key.wesl reads it from the uniform.
export const AGENT_SORT_BRICK: Vec3 = [32, 4, 4];

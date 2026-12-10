import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

// constants.wesl's DECAY_TILE_X/Y and DECAY_Z_CHUNK: the voxels one decay workgroup covers.
export const DECAY_TILE: Vec3 = [16, 4, 64];

import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldCacheTier } from './FieldCacheTier';

/** One unit of cache building: one tier's splat pass into one cube face. */
export type FieldCacheStep = { readonly face: CubeFace; readonly tier: FieldCacheTier };

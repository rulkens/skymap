import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldCacheSpan } from './FieldCacheSpan';
import type { FieldCacheTier } from './FieldCacheTier';

/** One unit of cache building: one span of one tier's instances, drawn into one cube face. */
export type FieldCacheStep = {
  readonly face: CubeFace;
  readonly tier: FieldCacheTier;
  readonly span: FieldCacheSpan;
};

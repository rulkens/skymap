import type { FieldCacheTier } from './FieldCacheTier';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/**
 * FieldCacheKey — everything the cubes' content depends on. No basis and no
 * exposure: the cubes hold every direction at exposure 1. Only `eye` compares
 * with a tolerance; the rest is exact.
 */
export type FieldCacheKey = {
  /** Galaxy frame, f64. */
  readonly eye: Vec3;
  readonly faceSizes: Readonly<Record<FieldCacheTier, number>>;
  /** Stage runs so far: any rebuild of the components or the ISM map moves it. */
  readonly contentRevision: number;
  /** The +X face's packed field header, then its dig header (2 × FIELD_HEADER_FLOATS). */
  readonly headers: Float32Array;
};

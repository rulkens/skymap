/**
 * FlowFieldMeta: the frame and normalisation stats of a velocity flow field, derived from a
 * decoded `ScalarCube` (`value_kind = 1`). Split off the cube so the loader can drop the voxel
 * buffer after GPU upload and keep only these scalars on the `FlowField` handle.
 */

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ScalarFieldFrameKind } from '../../../../../packages/shared/src/@types/data/volume/ScalarFieldFrameKind';

export type FlowFieldMeta = {
  /** Cube edge length in voxels; the cube is N³ (`dims[0]`). */
  readonly n: number;
  /** SG-cartesian Mpc position of the cube's lower (0,0,0) corner. */
  readonly origin: Vec3;
  /** Edge length of one cubic voxel in Mpc. */
  readonly voxelSizeMpc: number;
  /** Coordinate frame the cube lives in; renderer maps it to world. */
  readonly frameKind: ScalarFieldFrameKind;
  /** Overdensity δ range (the SCFD value-range slots on a velocity field). */
  readonly deltaMin: number;
  readonly deltaMax: number;
  /** Peak velocity magnitude in km/s. */
  readonly speedKmsMax: number;
  /** 99th-percentile velocity magnitude in km/s (robust normalisation). */
  readonly speedKmsP99: number;
  /** 99th-percentile overdensity δ (seeding-weight normalisation). */
  readonly deltaP99: number;
};

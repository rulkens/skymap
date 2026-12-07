import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** Level 0 of the dust pyramid as r8 codes, for the build's column integral (`dustColumnTau`).
 *  Galactic cartesian pc, the Sun at 0. */
export type DustBricks = {
  /** Low corner of the stored box. */
  readonly boxLoPc: Vec3;
  readonly voxelPc: number;
  /** The stored box, voxels: the texture's extent, where sampling clamps. */
  readonly dims: Vec3;
  /** Per axis, voxel index → its share of the brick id and of the offset inside the brick (both
   *  x fastest), so a texel is `bricks[bx + by + bz][ox + oy + oz]`. Built once per map. */
  readonly brickPart: readonly [Int32Array, Int32Array, Int32Array];
  readonly offsetPart: readonly [Int32Array, Int32Array, Int32Array];
  /** Code c decodes as expm1(c · log1p(nativePeak) / 255), ZGR23 per pc. */
  readonly nativePeak: number;
  /** Each brick's codes by `brickId`, x fastest. Empty bricks share one zero array, so the
   *  integrator's hot loop reads every brick alike. */
  readonly bricks: readonly Uint8Array[];
};

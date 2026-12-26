import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** How a workbench export is zero-padded to a grid `buildVolumePyramid`'s crop rule accepts. */
export type WorkbenchPadPlan = {
  readonly paddedDims: Vec3;
  /** Zero voxels added before voxel 0 on each axis; the high side gets the rest. */
  readonly lowPad: Vec3;
  /** The input origin moved down by `lowPad` voxels, so every voxel keeps its world position. */
  readonly originMpc: Vec3;
};

import { GRID_DIM_STEP } from '../../grid/gridDimStep.constant';

// Relative: far above the dust `dims × voxelSizeMpc / voxelSizeMpc` leaves
// (24 × 0.1 / 0.1 = 24.000000000000004), far below any real size difference.
const RELATIVE_DUST = 1e-10;

/** ceil8 — a voxel count rounded up to whole 8-voxel blocks (GRID_DIM_STEP); dust above
 *  a whole block is not a block more. */
export function ceil8(voxels: number): number {
  return Math.ceil((voxels * (1 - RELATIVE_DUST)) / GRID_DIM_STEP) * GRID_DIM_STEP;
}

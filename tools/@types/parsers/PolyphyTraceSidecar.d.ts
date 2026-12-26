import type { ScalarFieldFrameKind } from '../../../packages/shared/src/@types/data/volume/ScalarFieldFrameKind';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { PackedTraceInputLayout } from '../../../packages/shared/src/utils/volume/packLogTraceVoxels';

export type PolyphyTraceSidecar = {
  readonly dims: Vec3;
  readonly originMpc: Vec3;
  /** Per-axis voxel edge length, Mpc. Not collapsed — see spec Decision 3. */
  readonly voxelSizeMpc: Vec3;
  readonly frame: ScalarFieldFrameKind;
  readonly valueUnits?: string;
  /**
   * How the paired `.npy`'s bytes are laid out — same vocabulary
   * `packLogTraceVoxels` already uses. Optional: sidecars written before this
   * field existed omit it, and `compareTraceCubes.ts` treats that as unknown
   * rather than defaulting (a silent default is the X1 bug this field exists
   * to prevent — see final-review.md §A/X1).
   */
  readonly voxelOrder?: PackedTraceInputLayout;
  readonly provenance?: Record<string, unknown>;
};

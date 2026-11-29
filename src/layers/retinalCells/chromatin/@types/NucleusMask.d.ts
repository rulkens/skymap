import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** Where chromatin may lie (`buildNucleusMask`): inside the nuclear envelope, outside the
 * nucleolus, as voxels in the cell's µm, x fastest; 255 inside, 0 outside, a blank border round. */
export type NucleusMask = {
  /** The first voxel's corner, µm. */
  readonly originUm: Vec3;
  readonly voxelUm: number;
  readonly dims: readonly [number, number, number];
  readonly data: Uint8Array;
};

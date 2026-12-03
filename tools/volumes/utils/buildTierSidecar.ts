import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { TraceSidecarFile } from '../../../packages/shared/src/@types/data/volume/TraceSidecarFile';
import type { PolyphyTraceSidecar } from '../../@types/parsers/PolyphyTraceSidecar';

/** The polyphy-trace v1 sidecar text of one padded, downsampled tier. The origin is the padded
 *  grid's and the same for every tier (downsampling keeps the lower corner of voxel 0). */
export function buildTierSidecar(
  input: PolyphyTraceSidecar,
  tier: { dims: Vec3; originMpc: Vec3; factor: number; inputDims: Vec3; lowPad: Vec3 },
): string {
  const sidecar: TraceSidecarFile = {
    format: 'polyphy-trace',
    version: 1,
    dims: tier.dims,
    origin_mpc: tier.originMpc,
    voxel_size_mpc: [
      input.voxelSizeMpc[0] * tier.factor,
      input.voxelSizeMpc[1] * tier.factor,
      input.voxelSizeMpc[2] * tier.factor,
    ],
    voxel_order: 'c-order',
    frame: input.frame,
    ...(input.valueUnits !== undefined ? { value_units: input.valueUnits } : {}),
    provenance: {
      ...input.provenance,
      downsample_factor: tier.factor,
      padded_from: { dims: tier.inputDims, low_pad_voxels: tier.lowPad },
    },
  };
  return JSON.stringify(sidecar, null, 2);
}

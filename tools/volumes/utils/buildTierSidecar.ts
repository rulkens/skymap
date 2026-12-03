import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { PolyphyTraceSidecar } from '../../parsers/polyphyTraceSidecar';

/** The polyphy-trace v1 sidecar text of one padded, downsampled tier. The origin is the padded
 *  grid's and the same for every tier (downsampling keeps the lower corner of voxel 0). */
export function buildTierSidecar(
  input: PolyphyTraceSidecar,
  tier: { dims: Vec3; originMpc: Vec3; factor: number; inputDims: Vec3; lowPad: Vec3 },
): string {
  return JSON.stringify(
    {
      format: 'polyphy-trace',
      version: 1,
      dims: tier.dims,
      origin_mpc: tier.originMpc,
      voxel_size_mpc: input.voxelSizeMpc.map((v) => v * tier.factor),
      voxel_order: 'c-order',
      frame: input.frame,
      ...(input.valueUnits !== undefined ? { value_units: input.valueUnits } : {}),
      provenance: {
        ...input.provenance,
        downsample_factor: tier.factor,
        padded_from: { dims: tier.inputDims, low_pad_voxels: tier.lowPad },
      },
    },
    null,
    2,
  );
}

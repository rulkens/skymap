import type { VolumePyramidSidecar } from '../../@types/data/volume/VolumePyramidSidecar';
import type { GpuVolume } from '../../@types/rendering/GpuVolume';
import { VOLUME_UNIT_TO_MPC } from '../../../packages/shared/src/data/volume/volumeUnitToMpc';

/** The one place a sidecar's lengths become Mpc; every runtime reader takes them from here. */
export function volumePyramidPlacement(
  sidecar: VolumePyramidSidecar,
  baseLevel: 1 | 2,
): Pick<GpuVolume, 'placement' | 'gain' | 'nativeBox'> {
  const { gridDims, unit, voxelSize, origin, frame, dataBox, levelMax, codeTop } = sidecar;
  const { originVox, dims } = dataBox;
  const toMpc = VOLUME_UNIT_TO_MPC[unit];
  const voxelMpc = voxelSize * toMpc;
  return {
    placement: {
      frameKind: frame,
      rotation: [0, 0, 0, 1],
      origin: [
        origin[0] * toMpc + originVox[0] * voxelMpc,
        origin[1] * toMpc + originVox[1] * voxelMpc,
        origin[2] * toMpc + originVox[2] * voxelMpc,
      ],
      voxelSize: voxelMpc * 2 ** baseLevel,
      dims: [dims[0] >> baseLevel, dims[1] >> baseLevel, dims[2] >> baseLevel],
    },
    gain: Math.log1p(codeTop) / Math.log1p(levelMax[baseLevel]),
    nativeBox: {
      offset: [originVox[0] / gridDims[0], originVox[1] / gridDims[1], originVox[2] / gridDims[2]],
      scale: [dims[0] / gridDims[0], dims[1] / gridDims[1], dims[2] / gridDims[2]],
    },
  };
}

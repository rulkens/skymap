/**
 * loadScfdVolume — one `.scfd` under the scalar-field prefix into a `GpuVolume`. The decoded cube
 * is garbage once this returns: only the texture and a copied placement, converted to Mpc, leave.
 */

import { cubeModelMatrices } from '../../../utils/math/cubeModelMatrices';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import {
  decodeScalarField,
  SCALAR_FIELD_DATA_PREFIX,
} from '../../../../packages/shared/src/data/volume/scalarFieldFormat';
import { VOLUME_UNIT_TO_MPC } from '../../../../packages/shared/src/data/volume/volumeUnitToMpc';
import { gpuTextureFormatForChannels } from '../../../utils/gpu/gpuTextureFormatForChannels';
import {
  dataUrl,
  fetchWithProgress,
} from '../../../../packages/shared/src/services/loading/fetchWithProgress';

/** `stem` is the file name under the scalar-field prefix, without `.scfd`. */
export async function loadScfdVolume(
  device: GPUDevice,
  stem: string,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
): Promise<GpuVolume> {
  const buf = await fetchWithProgress(
    dataUrl(`${SCALAR_FIELD_DATA_PREFIX}/${stem}.scfd`),
    signal,
    onProgress,
  );
  const cube = decodeScalarField(buf);
  const [width, height, depthOrArrayLayers] = cube.dims;
  const size = { width, height, depthOrArrayLayers };
  const texture = device.createTexture({
    label: `density-volume-${stem}`,
    size,
    format: gpuTextureFormatForChannels(cube.channels),
    dimension: '3d',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  // f16 voxels: 2 bytes per channel.
  device.queue.writeTexture(
    { texture },
    cube.voxels,
    { bytesPerRow: width * 2 * cube.channels, rowsPerImage: height },
    size,
  );
  // Never hand the cube itself over as the placement: its lengths are in `cube.unit`, not Mpc,
  // and it would keep its voxels alive. The copy converts both lengths and drops the voxels.
  const { frameKind, rotation, unit, origin, voxelSize, dims } = cube;
  const toMpc = VOLUME_UNIT_TO_MPC[unit];
  const placement: GpuVolume['placement'] = {
    frameKind,
    rotation,
    origin: [origin[0] * toMpc, origin[1] * toMpc, origin[2] * toMpc],
    voxelSize: voxelSize * toMpc,
    dims,
  };
  return {
    texture,
    placement,
    ...cubeModelMatrices(placement),
    gain: 1,
    nativeBox: { offset: [0, 0, 0], scale: [1, 1, 1] },
  };
}

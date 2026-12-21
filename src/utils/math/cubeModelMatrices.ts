import { mat4 } from 'wgpu-matrix';
import type { CubePlacement } from '../../@types/rendering/CubePlacement';
import type { GpuVolume } from '../../@types/rendering/GpuVolume';
import { buildCubeModelMatrix } from './buildCubeModelMatrix';

/** The matrices a `GpuVolume` carries, so a draw does not rebuild them every frame. */
export function cubeModelMatrices(
  placement: CubePlacement,
): Pick<GpuVolume, 'modelMatrix' | 'invModelMatrix'> {
  const modelMatrix = buildCubeModelMatrix(placement);
  return { modelMatrix, invModelMatrix: mat4.inverse(modelMatrix) };
}

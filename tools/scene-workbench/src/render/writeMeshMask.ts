import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';
import { packMaskPolygon } from './packMaskPolygon';
import type { MeshGpuAsset } from './renderResources';
import { gpuBuffer } from '../../../../src/services/gpu/resources/gpuBuffer';

/** Uploads the preview-mask ring, growing `asset.mask` by reallocation — no corner cap. The
 *  renderer keys its bind group by the buffer, so a swap here rebuilds the group. */
export function writeMeshMask(
  device: GPUDevice,
  asset: MeshGpuAsset,
  ringM: readonly Vec2[] | null,
): void {
  const bytes = packMaskPolygon(ringM);
  if (bytes.byteLength > asset.mask.size) {
    const grown = gpuBuffer(
      device,
      'scene-workbench-mesh-mask',
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      bytes.byteLength,
    );
    asset.mask.destroy();
    asset.mask = grown;
  }
  device.queue.writeBuffer(asset.mask, 0, bytes);
}

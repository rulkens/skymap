import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { LidarGpuAsset } from './renderResources';
import { gpuBuffer } from '../../../../src/services/gpu/resources/gpuBuffer';

/**
 * Uploads a parsed `points.bin` record array as one instance buffer, stride
 * 16 (spec §5) — the renderer owns the pipeline that draws it.
 * `records` is a view onto the downloaded buffer, so `writeBuffer` gets the
 * view (not its backing `ArrayBuffer`): the header bytes sit in front of it.
 */
export function uploadPointCloud(
  gpu: GpuContext,
  records: Uint8Array,
  pointCount: number,
): LidarGpuAsset {
  const vertexBuffer = gpuBuffer(
    gpu.device,
    `scene-workbench-points-${pointCount}`,
    GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    records.byteLength,
  );
  gpu.device.queue.writeBuffer(vertexBuffer, 0, records);
  return { kind: 'pointCloud', vertexBuffer, pointCount, dispose: () => vertexBuffer.destroy() };
}

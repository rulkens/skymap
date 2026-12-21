import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { LidarGpuAsset } from './renderResources';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { vertexBuffer } from '../../../../src/services/gpu/resources/vertexBuffer';

/**
 * Uploads a parsed `points.bin` record array as one instance buffer, stride
 * 16 (spec §5) — the renderer owns the pipeline that draws it.
 * `records` is a view onto the downloaded buffer, so the upload gets the
 * view (not its backing `ArrayBuffer`): the header bytes sit in front of it.
 */
export function uploadPointCloud(
  gpu: GpuContext,
  records: Uint8Array,
  pointCount: number,
): LidarGpuAsset {
  const buffer = createResource(
    gpu.device,
    vertexBuffer(records.byteLength, records),
    `scene-workbench-points-${pointCount}`,
  );
  return {
    kind: 'pointCloud',
    vertexBuffer: buffer,
    pointCount,
    dispose: () => buffer.destroy(),
  };
}

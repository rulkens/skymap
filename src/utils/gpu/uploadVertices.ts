import type { VertexLayout } from '../../../packages/shared/src/@types/rendering/pipelines/VertexLayout';

/** Uploads the first `count` records of `staging` (a renderer's declared records array) to record `firstVertex` of `buffer`, which must already hold them. */
export function uploadVertices(
  device: GPUDevice,
  buffer: GPUBuffer,
  layout: VertexLayout,
  staging: Float32Array,
  count: number,
  firstVertex = 0,
): void {
  device.queue.writeBuffer(
    buffer,
    firstVertex * layout.arrayStride,
    staging as GPUAllowSharedBufferSource,
    0,
    (count * layout.arrayStride) >> 2,
  );
}

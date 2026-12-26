import type { MeshBuffers } from '../../../../@types/rendering/resources/MeshBuffers';

/** Bind the shared corner quad (slot 0) and `instances` (slot 1), then draw one quad per record. */
export function drawCloudBillboards(
  pass: GPURenderPassEncoder,
  corner: MeshBuffers<'positions'>,
  instances: GPUBuffer,
  count: number,
): void {
  pass.setVertexBuffer(0, corner.positions);
  pass.setVertexBuffer(1, instances);
  pass.setIndexBuffer(corner.index, corner.indexFormat);
  pass.drawIndexed(corner.indexCount, count);
}

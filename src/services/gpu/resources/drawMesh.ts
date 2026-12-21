import type { MeshBuffers } from '../../../@types/rendering/resources/MeshBuffers';

/** Bind `mesh`'s buffers (vertex slot i = `vertex[i]`) and draw it, indexed. */
export function drawMesh(pass: GPURenderPassEncoder, mesh: MeshBuffers): void {
  mesh.vertex.forEach((buffer, slot) => pass.setVertexBuffer(slot, buffer));
  pass.setIndexBuffer(mesh.index, mesh.indexFormat);
  pass.drawIndexed(mesh.indexCount);
}

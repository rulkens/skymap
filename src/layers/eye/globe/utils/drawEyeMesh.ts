import type { EyeGpuMesh } from '../@types/EyeGpuMesh';

/** Records one uploaded eye mesh with `pipeline`; the eye's bind group is already set. */
export function drawEyeMesh(
  pass: GPURenderPassEncoder,
  pipeline: GPURenderPipeline,
  mesh: EyeGpuMesh,
): void {
  const [positions, normals, indices] = mesh.buffers;
  pass.setPipeline(pipeline);
  pass.setVertexBuffer(0, positions!);
  pass.setVertexBuffer(1, normals!);
  pass.setIndexBuffer(indices!, 'uint32');
  pass.drawIndexed(mesh.indexCount);
}

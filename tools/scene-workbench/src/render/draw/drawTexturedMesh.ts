import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { SceneDisplay } from '../../../@types/SceneDisplay';
import type { TexturedMeshDef } from '../../../@types/TexturedMeshDef';
import type { MeshGpuAsset } from '../renderResources';
import { meshAssetBindGroup } from '../utils/meshAssetBindGroup';

export function drawTexturedMesh(
  pass: GPURenderPassEncoder,
  mesh: Ready<TexturedMeshDef>,
  assets: readonly MeshGpuAsset[],
  display: SceneDisplay,
): void {
  const { device, pipelines, resources } = mesh;
  pass.setPipeline(pipelines.mesh);
  for (const asset of assets) {
    pass.setBindGroup(1, meshAssetBindGroup(device, resources.sampler, asset));
    pass.setVertexBuffer(0, asset.positions);
    pass.setVertexBuffer(1, asset.uvs);
    pass.setIndexBuffer(asset.indices, 'uint32');
    pass.drawIndexed(asset.indexCount);
  }
  if (!display.mesh.wireframe) return;
  pass.setPipeline(pipelines.manifoldWire);
  for (const asset of assets) {
    pass.setVertexBuffer(0, asset.positions);
    pass.setIndexBuffer(asset.manifoldEdges, 'uint32');
    pass.drawIndexed(asset.manifoldEdgeIndexCount);
  }
  // Second, so a vertex shared with a manifold edge resolves orange.
  pass.setPipeline(pipelines.openWire);
  for (const asset of assets) {
    pass.setVertexBuffer(0, asset.positions);
    pass.setIndexBuffer(asset.openEdges, 'uint32');
    pass.drawIndexed(asset.openEdgeIndexCount);
  }
}

import type { MeshResources } from '../../../../../@types/rendering/MeshResources';

/** Every GPU object a resident mesh owns, released together: a partial release leaves it resident over dead buffers. */
export function releaseMeshResources(res: MeshResources): void {
  for (const buffer of res.vertexBuffers) buffer.destroy();
  res.indexBuffer.destroy();
  for (const texture of res.textures) texture.destroy();
  res.probe.cube.destroy();
  res.probe.depth.destroy();
  res.uniformBuffer.destroy();
  res.contactShadow?.texture.destroy();
  res.contactShadow?.uniformBuffer.destroy();
}

import type { MeshArrays } from '../../../@types/rendering/resources/MeshArrays';
import type { MeshBuffers } from '../../../@types/rendering/resources/MeshBuffers';
import type { MeshStreamName } from '../../../@types/rendering/resources/MeshStreamName';
import { createMeshBuffers } from './createMeshBuffers';

/**
 * Swap a mesh's contents in place, for a mesh whose data arrives after the renderer exists (built
 * off-thread). `mesh` keeps its identity, so the resource every draw reads needs no re-fetch; the
 * streams must be the keys the pipeline's vertex layout declares, in the same order.
 */
export function replaceMeshBuffers<K extends MeshStreamName>(
  device: GPUDevice,
  mesh: MeshBuffers<K>,
  arrays: MeshArrays<K>,
  label: string,
): void {
  const old = [...mesh.vertex, mesh.index];
  Object.assign(mesh, createMeshBuffers(device, { kind: 'meshBuffers', arrays }, label));
  for (const buffer of old) buffer.destroy();
}

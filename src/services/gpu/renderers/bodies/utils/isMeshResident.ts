import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** Whether `id`'s mesh is uploaded: the one residency fact a draw, a probe capture and a partition ask. */
export function isMeshResident(meshes: MeshBodyRenderer, id: string): boolean {
  return meshes.resources.meshes.cache.has(id);
}

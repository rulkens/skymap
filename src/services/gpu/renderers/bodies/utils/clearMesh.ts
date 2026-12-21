import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';
import { releaseMeshResources } from './releaseMeshResources';

/** Release `id`'s mesh and drop its shadow layer, so the next `dispatchMeshShadows` redraws or frees it. */
export function clearMesh(meshes: MeshBodyRenderer, id: string): void {
  const { resources } = meshes;
  const res = resources.meshes.get(id);
  if (res === undefined) return;
  releaseMeshResources(res);
  resources.meshes.delete(id);
  const { shadow } = resources;
  shadow.layers = shadow.layers.map((layer) => (layer?.caster.id === id ? null : layer));
  shadow.ranked = shadow.ranked.filter((layer) => layer.caster.id !== id);
}

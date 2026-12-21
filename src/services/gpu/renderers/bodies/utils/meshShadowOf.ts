import type { MeshShadowSlot } from '../../../../../@types/rendering/MeshShadowSlot';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** The body's layer as of the last `dispatchMeshShadows`; null without one (it reads lit). */
export function meshShadowOf(meshes: MeshBodyRenderer, id: string): MeshShadowSlot | null {
  return meshes.resources.shadow.ranked.find((layer) => layer.caster.id === id)?.shadow ?? null;
}

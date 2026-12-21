import type { MeshShadowLedger } from '../../../../../@types/rendering/MeshShadowLedger';
import { releaseResources } from '../../../resources/releaseResources';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';

/** Frees `id`'s mesh and drops its shadow layer from `ledger`, so the next `encodeMeshShadows` redraws or frees it. */
export function clearMesh(meshes: MeshBodyRenderer, id: string, ledger: MeshShadowLedger): void {
  const { resources } = meshes;
  releaseResources(resources.meshes, id);
  releaseResources(resources.contacts, id);
  ledger.layers = ledger.layers.map((layer) => (layer?.caster.id === id ? null : layer));
  ledger.ranked = ledger.ranked.filter((layer) => layer.caster.id !== id);
}

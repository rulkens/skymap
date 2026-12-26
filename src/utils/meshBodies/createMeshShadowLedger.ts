import type { MeshShadowLedger } from '../../@types/rendering/MeshShadowLedger';
import { MESH_SHADOW_SLOTS } from '../../data/mesh/meshShadowMap';

/** A ledger with every shadow layer free. */
export function createMeshShadowLedger(): MeshShadowLedger {
  return { layers: Array.from({ length: MESH_SHADOW_SLOTS }, () => null), ranked: [] };
}

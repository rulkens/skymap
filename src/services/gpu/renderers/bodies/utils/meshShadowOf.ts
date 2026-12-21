import type { MeshShadowLedger } from '../../../../../@types/rendering/MeshShadowLedger';
import type { MeshShadowSlot } from '../../../../../@types/rendering/MeshShadowSlot';

/** The body's layer as of the last `encodeMeshShadows`; null without one (it reads lit). */
export function meshShadowOf(ledger: MeshShadowLedger, id: string): MeshShadowSlot | null {
  return ledger.ranked.find((layer) => layer.caster.id === id)?.shadow ?? null;
}

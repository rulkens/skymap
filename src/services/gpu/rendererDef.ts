import type { Exact } from '../../@types/rendering/Exact';
import type { RendererDef } from '../../@types/rendering/RendererDef';

/** Identity at run time; at compile time it keeps the literal key names and refuses any key but the three. */
export function rendererDef<const D extends RendererDef>(def: Exact<RendererDef, D>): D {
  return def;
}

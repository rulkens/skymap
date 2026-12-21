import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { DustExtinctionDef } from './DustExtinctionDef';

/** The extinction march into the `extinction` row; it draws with `drawDustExtinction`. */
export type DustExtinctionRenderer = Renderer<DustExtinctionDef>;

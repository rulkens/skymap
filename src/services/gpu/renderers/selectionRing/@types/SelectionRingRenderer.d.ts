import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { SelectionRingDef } from './SelectionRingDef';

/**
 * The per-galaxy selection halo, a premultiplied-OVER overlay on the swap chain drawn by
 * `drawSelectionRing`. It holds no selection: the caller passes the frame's value.
 */
export type SelectionRingRenderer = Renderer<SelectionRingDef>;

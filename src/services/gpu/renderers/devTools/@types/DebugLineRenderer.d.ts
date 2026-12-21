import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { DebugLineDef } from './DebugLineDef';

/** The dedicated debug-draw pass's thick-line renderer; it draws with `drawDebugLines`. */
export type DebugLineRenderer = Renderer<DebugLineDef>;

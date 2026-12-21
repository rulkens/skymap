import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { MilkyWayPickDef } from './MilkyWayPickDef';

/**
 * The visible cloud has no pick pipeline, so this stamps one invisible billboard at the galactic
 * centre into the r32uint pick texture. It draws with `drawMilkyWayPick`.
 */
export type MilkyWayPickRenderer = Renderer<MilkyWayPickDef>;

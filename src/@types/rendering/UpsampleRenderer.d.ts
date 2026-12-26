import type { Renderer } from './Renderer';
import type { UpsampleDef } from './UpsampleDef';

/**
 * Fullscreen pass that reads a reduced-resolution offscreen and additively blends it into the
 * HDR target; drawn by `drawUpsample`. Several instances coexist, each owned by the subsystem
 * that feeds it, so one subsystem's gate can never suppress another's composite.
 */
export type UpsampleRenderer = Renderer<UpsampleDef>;

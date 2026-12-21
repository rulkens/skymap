import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { GalaxyPickDef } from './GalaxyPickDef';

/** The point-pick draw provider for the pick program; draws with `drawGalaxyPick` into a pass the pick program owns. */
export type GalaxyPickRenderer = Renderer<GalaxyPickDef>;

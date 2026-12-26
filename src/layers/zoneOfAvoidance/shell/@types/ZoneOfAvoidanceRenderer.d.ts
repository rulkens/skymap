import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { ZoneOfAvoidanceDef } from './ZoneOfAvoidanceDef';

/**
 * The galactic-plane dust band: a translucent shell between two radii, masked to a
 * galactic-latitude wedge, ray-marched in the fragment stage like the horizon shell. It draws
 * with `drawZoneOfAvoidance` and stamps its pick with `drawZoneOfAvoidancePick`, which reruns
 * the same march so a click only registers where the band's density is perceptible.
 */
export type ZoneOfAvoidanceRenderer = Renderer<ZoneOfAvoidanceDef>;

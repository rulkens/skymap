import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { PlanetDef } from './PlanetDef';

/**
 * A flat-lit albedo planet drawn into the opaque near-field foreground target (lambert against
 * the body-local sun direction plus a small ambient floor; no texture). Draws with `drawPlanet`,
 * once per body-m slab row, each planet in its own slice of `resources.instances` so same-submit
 * writes never clobber.
 */
export type PlanetRenderer = Renderer<PlanetDef>;

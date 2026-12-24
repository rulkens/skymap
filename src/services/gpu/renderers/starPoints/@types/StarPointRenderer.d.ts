import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { StarPointDef } from './StarPointDef';

/**
 * The far half of the star LOD: a star too small to resolve as a sphere is a screen-aligned soft
 * dot sized from its absolute magnitude, into the depthless HDR accumulation. It draws with
 * `drawStarPoints`.
 */
export type StarPointRenderer = Renderer<StarPointDef>;

import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StarDef } from './StarDef';

/**
 * A resolved (sphere-filling) star drawn flat-emissive into the near-field foreground target:
 * the close-approach half of the star LOD (far out it is an additive point, `StarPointRenderer`).
 * It draws with `drawStar`.
 */
export type StarRenderer = Renderer<StarDef>;

import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { BodyGlintDef } from './BodyGlintDef';

/**
 * The sub-pixel scene bodies as brightness-scaled additive point sprites in the depthless HDR
 * accumulation: the far half of the body LOD. A value of specs and resources; it draws with
 * `drawBodyGlints`.
 */
export type BodyGlintRenderer = Renderer<BodyGlintDef>;

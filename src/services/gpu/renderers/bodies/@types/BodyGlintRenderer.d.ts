import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { BodyGlintDef } from './BodyGlintDef';

/**
 * The black-hole markers as brightness-scaled additive point sprites in the depthless HDR
 * accumulation. A value of specs and resources; it draws with `drawBodyGlints`.
 */
export type BodyGlintRenderer = Renderer<BodyGlintDef>;

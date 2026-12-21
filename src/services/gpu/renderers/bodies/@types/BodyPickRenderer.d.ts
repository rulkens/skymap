import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { BodyPickDef } from './BodyPickDef';

/**
 * The r32uint pick provider for the NEAR0 foreground bodies, recording into a pick pass the pick
 * program owns. `drawBodyPickSphere` and `drawBodyPickPoints` take a slot per call within one
 * submit; `beginBodyPickSubmit` resets the slots, once per submit.
 */
export type BodyPickRenderer = Renderer<BodyPickDef>;

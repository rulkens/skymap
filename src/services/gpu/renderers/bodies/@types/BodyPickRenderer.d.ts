import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { BodyPickDef } from './BodyPickDef';

/**
 * The r32uint pick provider for the NEAR0 foreground bodies, recording into a pick pass the pick
 * program owns. `drawBodyPickSphere` and `drawBodyPickPoints` each name their draw (`callKey`), so
 * one submit can record any number of them.
 */
export type BodyPickRenderer = Renderer<BodyPickDef>;

import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { LabelPickDef } from './LabelPickDef';

/**
 * The r32uint pick provider for rendered text labels, one per slab (the pick target's depth
 * format and the slab's depth convention are baked in). It records into a pick pass the pick
 * program owns, with `drawLabelPicks`.
 */
export type LabelPickRenderer = Renderer<LabelPickDef>;

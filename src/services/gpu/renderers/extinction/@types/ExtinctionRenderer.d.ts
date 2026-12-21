import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { ExtinctionDef } from './ExtinctionDef';

/** One per star Layer: the extinction bind group every one of its pipelines shares (`extinctionBindGroup`). */
export type ExtinctionRenderer = Renderer<ExtinctionDef>;

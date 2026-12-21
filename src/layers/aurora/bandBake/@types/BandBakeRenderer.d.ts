import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { BandBakeDef } from './BandBakeDef';

/** The band bake's pipelines; `bakeAuroraBand` runs them. */
export type BandBakeRenderer = Renderer<BandBakeDef>;

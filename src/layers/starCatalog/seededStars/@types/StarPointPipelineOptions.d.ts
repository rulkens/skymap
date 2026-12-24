import type { ExtinctionVariant } from '../../@types/ExtinctionVariant';
import type { StarPointRendererOptions } from './StarPointRendererOptions';

/** `starPointPipeline`'s options: the renderer's, plus the dust variant. */
export type StarPointPipelineOptions = StarPointRendererOptions & {
  readonly variant: ExtinctionVariant;
};

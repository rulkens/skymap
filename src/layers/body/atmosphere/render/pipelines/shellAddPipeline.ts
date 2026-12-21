import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { ADD_BLEND } from '../../data/atmosphereBlends.constants';
import { shellPipelineSpec } from '../../utils/shellPipelineSpec';

/** The ADD half, drawn after `shellPipeline`'s MULTIPLY; none where one dual-source draw does both. */
export function shellAddPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec | undefined {
  return opts.dualSource
    ? undefined
    : shellPipelineSpec('atmosphere-shell-add-pipeline', 'fsAdd', opts.targetFormat, ADD_BLEND);
}

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { ADD_BLEND } from '../../data/atmosphereBlends.constants';
import { aerialApplyPipelineSpec } from '../../utils/aerialApplyPipelineSpec';

/** The ADD half, drawn after `aerialApplyPipeline`'s MULTIPLY; none where one dual-source draw does both. */
export function aerialApplyAddPipeline(
  opts: AtmospherePipelineOptions,
): RenderPipelineSpec | undefined {
  return opts.dualSource
    ? undefined
    : aerialApplyPipelineSpec(
        'atmosphere-aerial-add-pipeline',
        'fsAerialAdd',
        opts.targetFormat,
        ADD_BLEND,
      );
}

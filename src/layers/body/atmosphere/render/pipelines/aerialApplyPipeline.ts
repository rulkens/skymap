import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { MULTIPLY_BLEND } from '../../data/atmosphereBlends.constants';
import { DUAL_SOURCE_BLEND } from '../../../../../data/rendering/dualSourceBlend';
import { aerialApplyPipelineSpec } from '../../utils/aerialApplyPipelineSpec';
import DUAL_SOURCE from '../../../../../services/gpu/shaders/atmosphere/aerialPerspective/fragmentDualSource.wesl?static';

/** The apply's first (or only) draw: the MULTIPLY half, or the whole thing in one dual-source draw. */
export function aerialApplyPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return opts.dualSource
    ? aerialApplyPipelineSpec(
        'atmosphere-aerial-dual-source-pipeline',
        'fsAerialDualSource',
        opts.targetFormat,
        DUAL_SOURCE_BLEND,
        undefined,
        DUAL_SOURCE,
      )
    : aerialApplyPipelineSpec(
        'atmosphere-aerial-multiply-pipeline',
        'fsAerialMultiply',
        opts.targetFormat,
        MULTIPLY_BLEND,
      );
}

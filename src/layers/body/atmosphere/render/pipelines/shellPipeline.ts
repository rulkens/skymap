import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { MULTIPLY_BLEND } from '../../data/atmosphereBlends.constants';
import { DUAL_SOURCE_BLEND } from '../../../../../data/rendering/dualSourceBlend';
import { shellPipelineSpec } from '../../utils/shellPipelineSpec';
import SHELL_DUAL_SOURCE from '../../../../../services/gpu/shaders/atmosphere/shell/fragmentDualSource.wesl?static';

/** The shell's first (or only) draw: the MULTIPLY half, or the whole thing in one dual-source draw. */
export function shellPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return opts.dualSource
    ? shellPipelineSpec(
        'atmosphere-shell-dual-source-pipeline',
        'fsDualSource',
        opts.targetFormat,
        DUAL_SOURCE_BLEND,
        undefined,
        SHELL_DUAL_SOURCE,
      )
    : shellPipelineSpec(
        'atmosphere-shell-multiply-pipeline',
        'fsMultiply',
        opts.targetFormat,
        MULTIPLY_BLEND,
      );
}

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { MULTIPLY_BLEND } from '../../data/atmosphereBlends.constants';
import { PROBE_FACE_DEPTH_STATE } from '../../data/probeFaceDepthState';
import { shellPipelineSpec } from '../../utils/shellPipelineSpec';

export function probeShellMultiplyPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-probe-shell-multiply-pipeline',
    'fsMultiply',
    opts.targetFormat,
    MULTIPLY_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

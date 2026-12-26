import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { ADD_BLEND } from '../../data/atmosphereBlends.constants';
import { PROBE_FACE_DEPTH_STATE } from '../../data/probeFaceDepthState';
import { shellPipelineSpec } from '../../utils/shellPipelineSpec';

export function probeShellAddPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-probe-shell-add-pipeline',
    'fsAdd',
    opts.targetFormat,
    ADD_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

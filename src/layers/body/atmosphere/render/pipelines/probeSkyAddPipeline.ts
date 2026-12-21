import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { ADD_BLEND } from '../../data/atmosphereBlends.constants';
import { PROBE_FACE_DEPTH_STATE } from '../../data/probeFaceDepthState';
import { aerialApplyPipelineSpec } from '../../utils/aerialApplyPipelineSpec';

export function probeSkyAddPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return aerialApplyPipelineSpec(
    'atmosphere-probe-sky-add-pipeline',
    'fsAerialAdd',
    opts.targetFormat,
    ADD_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

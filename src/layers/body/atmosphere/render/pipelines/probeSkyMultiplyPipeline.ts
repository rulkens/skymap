import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AtmospherePipelineOptions } from '../../@types/AtmospherePipelineOptions';
import { MULTIPLY_BLEND } from '../../data/atmosphereBlends.constants';
import { PROBE_FACE_DEPTH_STATE } from '../../data/probeFaceDepthState';
import { aerialApplyPipelineSpec } from '../../utils/aerialApplyPipelineSpec';

/** The ground passes after the probe sky overdraw it. */
export function probeSkyMultiplyPipeline(opts: AtmospherePipelineOptions): RenderPipelineSpec {
  return aerialApplyPipelineSpec(
    'atmosphere-probe-sky-multiply-pipeline',
    'fsProbeSkyMultiply',
    opts.targetFormat,
    MULTIPLY_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationCoherence.wesl?static';
import { COHERENCE_LAYOUT } from '../layouts/coherenceLayout';

export function coherencePipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationCoherencePipe',
    layout: [COHERENCE_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}

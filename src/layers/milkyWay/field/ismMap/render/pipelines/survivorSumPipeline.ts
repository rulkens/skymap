import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';
import { SURVIVOR_SUM_LAYOUT } from '../layouts/survivorSumLayout';

export function survivorSumPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapRingReduceSurvivorSumPipe',
    layout: [SURVIVOR_SUM_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csSurvivorSum' },
  };
}

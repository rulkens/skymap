import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';
import { RING_MEANS_LAYOUT } from '../layouts/ringMeansLayout';

export function ringMeansPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapRingReduceRingMeansPipe',
    layout: [RING_MEANS_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csRingMeans' },
  };
}

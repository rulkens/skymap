import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';
import { ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT } from '../layouts/armCloudFluxWeightSumLayout';

export function armCloudFluxWeightSumPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapRingReduceArmCloudFluxWeightSumPipe',
    layout: [ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csArmCloudFluxWeightSum' },
  };
}

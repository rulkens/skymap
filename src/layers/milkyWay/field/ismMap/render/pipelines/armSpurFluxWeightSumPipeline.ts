import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';
import { ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT } from '../layouts/armSpurFluxWeightSumLayout';

export function armSpurFluxWeightSumPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapRingReduceArmSpurFluxWeightSumPipe',
    layout: [ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csArmSpurFluxWeightSum' },
  };
}

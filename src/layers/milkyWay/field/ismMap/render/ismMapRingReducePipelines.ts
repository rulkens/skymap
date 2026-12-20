/** The ring-reduce kernels as data: one module, four entry points. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

import ringReduceWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';

const RING_REDUCE: ShaderSource = { label: 'galaxy:ismMapRingReduce', code: ringReduceWgsl };

export const RING_MEANS_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceRingMeansPipe',
  layout: 'auto',
  compute: { module: RING_REDUCE, entryPoint: 'csRingMeans' },
};
export const SURVIVOR_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceSurvivorSumPipe',
  layout: 'auto',
  compute: { module: RING_REDUCE, entryPoint: 'csSurvivorSum' },
};
export const ARM_CLOUD_FLUX_WEIGHT_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceArmCloudFluxWeightSumPipe',
  layout: 'auto',
  compute: { module: RING_REDUCE, entryPoint: 'csArmCloudFluxWeightSum' },
};
export const ARM_SPUR_FLUX_WEIGHT_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceArmSpurFluxWeightSumPipe',
  layout: 'auto',
  compute: { module: RING_REDUCE, entryPoint: 'csArmSpurFluxWeightSum' },
};

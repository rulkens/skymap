/** The ring-reduce kernels as data: one module, four entry points. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

import ringReduceWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';

const RING_REDUCE: ShaderSource = { label: 'galaxy:ismMapRingReduce', code: ringReduceWgsl };

/** Each kernel owns a disjoint binding range of the one module, so each gets its own group-0 layout. */
export const RING_MEANS_LAYOUT = bindGroupLayoutSpec('ism-map-ring-means-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.COMPUTE,
    texture: { sampleType: 'unfilterable-float' },
  },
  bufferEntry(1, GPUShaderStage.COMPUTE, 'storage'),
]);
export const SURVIVOR_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-survivor-sum-bgl', [
  bufferEntry(2, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(3, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
]);
export const ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-arm-cloud-flux-bgl', [
  bufferEntry(5, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(6, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(7, GPUShaderStage.COMPUTE, 'storage'),
]);
export const ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-arm-spur-flux-bgl', [
  bufferEntry(8, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(9, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(10, GPUShaderStage.COMPUTE, 'storage'),
]);

export const RING_MEANS_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceRingMeansPipe',
  layout: [RING_MEANS_LAYOUT],
  compute: { module: RING_REDUCE, entryPoint: 'csRingMeans' },
};
export const SURVIVOR_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceSurvivorSumPipe',
  layout: [SURVIVOR_SUM_LAYOUT],
  compute: { module: RING_REDUCE, entryPoint: 'csSurvivorSum' },
};
export const ARM_CLOUD_FLUX_WEIGHT_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceArmCloudFluxWeightSumPipe',
  layout: [ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT],
  compute: { module: RING_REDUCE, entryPoint: 'csArmCloudFluxWeightSum' },
};
export const ARM_SPUR_FLUX_WEIGHT_SUM_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapRingReduceArmSpurFluxWeightSumPipe',
  layout: [ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT],
  compute: { module: RING_REDUCE, entryPoint: 'csArmSpurFluxWeightSum' },
};

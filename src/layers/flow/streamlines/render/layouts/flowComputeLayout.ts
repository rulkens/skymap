import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** One layout, one bind group for seed, advect and streamline; COMPUTE on every entry, bindings as `flow/compute.wesl` @group(0). */
export const FLOW_COMPUTE_LAYOUT = bindGroupLayoutSpec('flow-compute-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'storage'),
  {
    binding: 1,
    visibility: GPUShaderStage.COMPUTE,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  bufferEntry(3, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(5, GPUShaderStage.COMPUTE, 'storage'),
]);

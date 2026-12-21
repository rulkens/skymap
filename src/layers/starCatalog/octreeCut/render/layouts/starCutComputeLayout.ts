import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const STAR_CUT_COMPUTE_LAYOUT = bindGroupLayoutSpec('star-cut-compute-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(1, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(3, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(5, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(6, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(7, GPUShaderStage.COMPUTE, 'read-only-storage'),
]);

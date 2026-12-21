import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const SURVIVOR_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-survivor-sum-bgl', [
  bufferEntry(2, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(3, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
]);

import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-arm-spur-flux-bgl', [
  bufferEntry(8, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(9, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(10, GPUShaderStage.COMPUTE, 'storage'),
]);

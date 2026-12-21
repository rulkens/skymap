import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT = bindGroupLayoutSpec('ism-map-arm-cloud-flux-bgl', [
  bufferEntry(5, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(6, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(7, GPUShaderStage.COMPUTE, 'storage'),
]);

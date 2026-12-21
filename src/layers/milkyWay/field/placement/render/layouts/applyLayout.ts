import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const APPLY_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-apply-bgl', [
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'storage'),
]);

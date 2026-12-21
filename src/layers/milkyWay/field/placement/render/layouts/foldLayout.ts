import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const FOLD_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-fold-bgl', [
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(4, CS, 'storage'),
]);

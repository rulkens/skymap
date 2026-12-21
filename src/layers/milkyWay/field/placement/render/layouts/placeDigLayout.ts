import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const PLACE_DIG_VEIL_LAYOUT = bindGroupLayoutSpec('ism-map-place-dig-veil-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'storage'),
]);

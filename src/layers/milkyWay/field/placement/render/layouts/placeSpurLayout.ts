import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const PLACE_ARM_SPUR_CLOUD_LAYOUT = bindGroupLayoutSpec('ism-map-place-spur-cloud-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'storage'),
  bufferEntry(3, CS, 'storage'),
]);

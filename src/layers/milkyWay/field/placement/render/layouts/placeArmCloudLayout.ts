import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;
/** Bindings 2 and 4 are dead pass-throughs for a shared function's fixed signature; the shader still declares them. */
export const PLACE_ARM_CLOUD_LAYOUT = bindGroupLayoutSpec('ism-map-place-arm-cloud-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  { binding: 2, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'read-only-storage'),
  bufferEntry(5, CS, 'storage'),
]);

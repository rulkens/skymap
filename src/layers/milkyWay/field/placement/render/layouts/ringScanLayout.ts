import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;
/** Only the ring-scan kernel reads the map and the envelope; fold and apply use subsets of the shared binding numbers. */
export const RING_SCAN_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-ring-scan-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(2, CS, 'read-only-storage'),
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'storage'),
  bufferEntry(5, CS, 'read-only-storage'),
]);

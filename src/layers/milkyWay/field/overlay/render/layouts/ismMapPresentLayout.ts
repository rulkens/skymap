import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;

/** Binding 0 is io.wesl's camera uniform, read by the fragment stage only. */
export const ISM_MAP_PRESENT_LAYOUT = bindGroupLayoutSpec('ism-map-present-bgl', [
  bufferEntry(0, FS, 'uniform'),
  { binding: 1, visibility: FS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: FS, sampler: { type: 'filtering' } },
  bufferEntry(3, FS, 'uniform'),
  bufferEntry(4, FS, 'read-only-storage'),
]);

import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;

/** Dust transmit and present both read the dust map by `textureLoad` under a fragment-only uniform. */
export const DUST_MAP_READER_LAYOUT = bindGroupLayoutSpec('galaxy-dust-map-reader-bgl', [
  bufferEntry(0, FS, 'uniform'),
  { binding: 2, visibility: FS, texture: { sampleType: 'unfilterable-float' } },
]);

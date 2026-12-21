import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;
const VS_FS = GPUShaderStage.VERTEX | FS;

/** Shells and dig: the ridged-noise term only. */
export const HII_EROSION_LAYOUT = bindGroupLayoutSpec('galaxy-hii-erosion-bgl', [
  bufferEntry(0, VS_FS, 'uniform'),
  bufferEntry(1, VS_FS, 'read-only-storage'),
  { binding: 4, visibility: FS, texture: { sampleType: 'float', viewDimension: '3d' } },
  { binding: 5, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 6, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 17, visibility: FS, texture: { sampleType: 'float', viewDimension: '2d-array' } },
]);

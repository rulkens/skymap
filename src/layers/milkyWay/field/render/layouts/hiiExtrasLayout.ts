import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;
const VS_FS = GPUShaderStage.VERTEX | FS;

/** Background extras' concatenated mixture imports both terms. */
export const HII_EXTRAS_LAYOUT = bindGroupLayoutSpec('galaxy-hii-extras-bgl', [
  bufferEntry(0, VS_FS, 'uniform'),
  bufferEntry(1, VS_FS, 'read-only-storage'),
  bufferEntry(3, FS, 'uniform'),
  { binding: 7, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 8, visibility: FS, texture: { sampleType: 'float', viewDimension: '2d' } },
  { binding: 4, visibility: FS, texture: { sampleType: 'float', viewDimension: '3d' } },
  { binding: 5, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 6, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 17, visibility: FS, texture: { sampleType: 'float', viewDimension: '2d-array' } },
  { binding: 10, visibility: FS, texture: { sampleType: 'float', viewDimension: '3d' } },
  { binding: 11, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 12, visibility: FS, texture: { sampleType: 'float', viewDimension: '3d' } },
  { binding: 13, visibility: FS, sampler: { type: 'filtering' } },
]);

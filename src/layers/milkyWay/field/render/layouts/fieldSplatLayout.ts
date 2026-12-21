import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;
const VS_FS = GPUShaderStage.VERTEX | FS;

export const FIELD_SPLAT_LAYOUT = bindGroupLayoutSpec('galaxy-field-splat-bgl', [
  bufferEntry(0, VS_FS, 'uniform'),
  bufferEntry(1, VS_FS, 'read-only-storage'),
  { binding: 6, visibility: FS, sampler: { type: 'filtering' } },
  { binding: 17, visibility: FS, texture: { sampleType: 'float', viewDimension: '2d-array' } },
  bufferEntry(15, VS_FS, 'read-only-storage'),
  bufferEntry(16, VS_FS, 'read-only-storage'),
]);

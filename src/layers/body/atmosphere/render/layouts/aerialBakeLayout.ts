import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { FROXEL_FORMAT } from '../../data/lutFormat.constants';

// Mirrors `bake.wesl`'s `@group(0)` exactly.
// `viewDimension: '3d'` is NOT optional: it defaults to '2d' and the bind
// group would be rejected against a 3D view.
export const AERIAL_BAKE_LAYOUT = bindGroupLayoutSpec('atmosphere-froxel-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(1, GPUShaderStage.COMPUTE, 'uniform'),
  { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  bufferEntry(5, GPUShaderStage.COMPUTE, 'uniform'),
  {
    binding: 6,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: FROXEL_FORMAT, viewDimension: '3d' },
  },
  {
    binding: 7,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: FROXEL_FORMAT, viewDimension: '3d' },
  },
]);

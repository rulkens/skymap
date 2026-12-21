import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { PATCH_INSTANCE } from './patchInstance.constants';

/** Bindings 0/1/2/4: the vertex stage's, present in every variant. */
export const SURFACE_TILE_SHARED_LAYOUT_ENTRIES: readonly GPUBindGroupLayoutEntry[] = [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.VERTEX,
    buffer: { type: 'read-only-storage', minBindingSize: PATCH_INSTANCE.size },
  },
  // Terrain-RGB codes are `textureLoad`ed by the vertex stage, never sampled: unfilterable.
  {
    binding: 2,
    visibility: GPUShaderStage.VERTEX,
    texture: { sampleType: 'unfilterable-float' },
  },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
];

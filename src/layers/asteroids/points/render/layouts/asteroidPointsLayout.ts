import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Group 0 of the dot and pick pipelines: occluders and depth (lib/trailOcclusion), uniforms, the solver's rows. */
export const ASTEROID_POINTS_LAYOUT = bindGroupLayoutSpec('asteroid-points-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.VERTEX, texture: { sampleType: 'depth' } },
  bufferEntry(2, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(5, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(6, GPUShaderStage.VERTEX, 'read-only-storage'),
]);

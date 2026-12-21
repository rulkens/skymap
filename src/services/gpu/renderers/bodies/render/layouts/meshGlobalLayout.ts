import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

/** Group 1: the material sampler, the env-BRDF LUT and the LUT's clamp sampler. */
export const MESH_GLOBAL_LAYOUT = bindGroupLayoutSpec('meshBody-global-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Group 0 of the dot and pick pipelines: occluders and depth (lib/trailOcclusion), uniforms, the profile table. */
export const SATELLITE_POINTS_LAYOUT = bindGroupLayoutSpec('satellite-points-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  bufferEntry(2, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'uniform'),
]);

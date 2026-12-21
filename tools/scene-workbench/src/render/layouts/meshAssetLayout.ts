import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const MESH_ASSET_LAYOUT = bindGroupLayoutSpec('scene-textured-mesh-asset', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'read-only-storage'),
]);

import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

// 0: CameraUniforms (vertex); 1: Label3DData[] (vertex); 2/3: atlas array + sampler (fragment),
// the bindings the label BGL uses, which lets fragment.wesl import `shadeMsdf` instead of copying it.
export const LABEL3D_LAYOUT = bindGroupLayoutSpec('label3d-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

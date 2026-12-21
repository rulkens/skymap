import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

// Group 0: uniforms and records for the vertex stage, the atlas (2, 3, read by lib/msdf.wesl)
// and the style table at 4. The mask fragment reads the uniforms too: the output size maps its
// px onto a mask of another size.
export const LABEL_LAYOUT = bindGroupLayoutSpec('label-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  bufferEntry(4, GPUShaderStage.VERTEX, 'read-only-storage'),
]);

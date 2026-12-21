import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

// Group 0 bindings 0-1 are lib/trailOcclusion.wesl's (occluder spheres, sampled scene depth); 2 is ours.
export const SAMPLED_TRAIL_LAYOUT = bindGroupLayoutSpec('sampled-trail-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  {
    binding: 2,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: {
      type: 'uniform',
      hasDynamicOffset: true,
      minBindingSize: VERTEX.structs.TrailUniforms.uniform.size,
    },
  },
]);

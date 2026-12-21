import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

// group 0: [0] AtmosphereUniforms, [1] sampler, [2] skyView tex, [3] transmittance
//          tex, [4] ring-alpha strip, [5] sampled scene depth, [6] its unproject frame.
export const SHELL_LAYOUT = bindGroupLayoutSpec('atmosphere-shell-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  bufferEntry(6, GPUShaderStage.FRAGMENT, 'uniform'),
]);

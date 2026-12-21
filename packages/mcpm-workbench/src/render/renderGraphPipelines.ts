/** renderGraphPipelines — the tonemap resolve to the swap-chain, as data. */
import type { RenderPipelineSpec } from '../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../shared/src/services/gpu/pipelines/bufferEntry';
import blitWgsl from './shaders/mcpmBlit.wesl?static';

const FS = GPUShaderStage.FRAGMENT;

/** blit.wesl's group(0): the HDR accum texture, a linear sampler, the Blit uniform. */
export const BLIT_LAYOUT = bindGroupLayoutSpec('mcpm-blit-layout', [
  { binding: 0, visibility: FS, texture: { sampleType: 'float' } },
  { binding: 1, visibility: FS, sampler: { type: 'filtering' } },
  bufferEntry(2, FS, 'uniform'),
]);

export function blitPipeline(swapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'mcpm-blit',
    layout: [BLIT_LAYOUT],
    vertex: { module: blitWgsl, entryPoint: 'vsFullscreen' },
    fragment: { module: blitWgsl, entryPoint: 'fsTonemap', targets: [{ format: swapFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}

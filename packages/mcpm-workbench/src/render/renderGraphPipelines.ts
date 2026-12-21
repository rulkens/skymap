/** renderGraphPipelines — the tonemap resolve to the swap-chain, as data. */
import type { RenderPipelineSpec } from '../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutOf } from '../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import blitWgsl from './shaders/mcpmBlit.wesl?static';

/** mcpmBlit.wesl's group(0): the HDR accum texture, a linear sampler, the Blit uniform. */
export const BLIT_LAYOUT = bindGroupLayoutOf(blitWgsl, 0);

export function blitPipeline(swapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'mcpm-blit',
    layout: [BLIT_LAYOUT],
    vertex: { module: blitWgsl, entryPoint: 'vsFullscreen' },
    fragment: { module: blitWgsl, entryPoint: 'fsTonemap', targets: [{ format: swapFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}

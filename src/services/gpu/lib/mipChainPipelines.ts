/**
 * mipChainPipelines — the mip-blit pipeline as data, one per destination format.
 * A texture upload is a job: it awaits `renderPipeline(device, mipChainPipeline(format))`
 * (one shared compile per format), then `generateMipChain` runs synchronously.
 */

import MIP_BLIT from '../shaders/lib/mipBlit.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';

export const MIP_BLIT_LAYOUT = bindGroupLayoutOf(MIP_BLIT, 0);

/** The colour target is the texture being filled, so the format is the texture's own. */
export function mipChainPipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'mipBlit-pipeline',
    layout: [MIP_BLIT_LAYOUT],
    vertex: { module: MIP_BLIT, entryPoint: 'vs' },
    fragment: { module: MIP_BLIT, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  };
}

/**
 * mipChainPipelines — the mip-blit pipeline as data, one per destination format.
 * Owners compile theirs when constructed, so `generateMipChain` stays synchronous.
 */

import mipBlitCode from '../shaders/lib/mipBlit.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';

const MIP_BLIT: ShaderSource = { label: 'mipBlit', code: mipBlitCode };

export const MIP_BLIT_LAYOUT = bindGroupLayoutSpec('mipBlit-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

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

/** Compiles one pipeline per format; the returned lookup throws on a format not listed. */
export async function compileMipChainPipelines(
  device: GPUDevice,
  formats: Iterable<GPUTextureFormat>,
): Promise<(format: GPUTextureFormat) => GPURenderPipeline> {
  const unique = [...new Set(formats)];
  const compiled = await Promise.all(
    unique.map((f) => renderPipeline(device, mipChainPipeline(f))),
  );
  const byFormat = new Map(unique.map((f, i) => [f, compiled[i]!]));
  return (format) => {
    const pipeline = byFormat.get(format);
    if (!pipeline) throw new Error(`no mip-chain pipeline compiled for ${format}`);
    return pipeline;
  };
}

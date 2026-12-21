/**
 * mipChainPipelines — the mip-blit pipeline as data, one per destination format.
 * A texture upload is a job: it awaits `renderPipeline(device, mipChainPipeline(format))`
 * (one shared compile per format), then `generateMipChain` runs synchronously.
 * `compileMipChainPipelines` remains only for `meshBodyRenderer`'s synchronous `setMesh`.
 */

import MIP_BLIT from '../shaders/lib/mipBlit.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { specFamily } from '../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';

export const MIP_BLIT_LAYOUT = bindGroupLayoutSpec('mipBlit-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

/** The colour target is the texture being filled, so the format is the texture's own. */
export const mipChainPipeline = specFamily(function mipChainPipeline(
  format: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'mipBlit-pipeline',
    layout: [MIP_BLIT_LAYOUT],
    vertex: { module: MIP_BLIT, entryPoint: 'vs' },
    fragment: { module: MIP_BLIT, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  };
});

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

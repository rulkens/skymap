/**
 * domeResampleRenderer — a covering triangle that fisheye-resamples the five
 * `dome-cube` faces into `hdr` (`shaders/domeResample`), and a second pipeline
 * that carries their occlusion masks to the same image. One sampled texture,
 * no uniforms: the tilt lives only in the face rotations baked into
 * `dome-cube`'s layers. Bind group rebuilt per draw, same reason as
 * `cubeFaceBlitRenderer`: a cached group could bind a view `reconcile()` replaced.
 */

import type { DomeResampleRenderer } from '../../../../@types/rendering/DomeResampleRenderer';
import { rendererFacet } from '../../rendererFacet';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  DOME_RESAMPLE_LAYOUT,
  DOME_RESAMPLE_OCCLUSION_LAYOUT,
  domeResampleOcclusionPipeline,
  domeResamplePipeline,
} from './domeResampleRendererPipelines';

export function createDomeResampleRenderer(init: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
  readonly occlusionFormat: GPUTextureFormat;
}): DomeResampleRenderer {
  const { device, targetFormat, occlusionFormat } = init;

  const sampler = device.createSampler({
    label: 'domeResample-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'clamp-to-edge',
    addressModeV: 'clamp-to-edge',
  });

  const resampleLayout = bindGroupLayout(device, DOME_RESAMPLE_LAYOUT);
  const occlusionLayout = bindGroupLayout(device, DOME_RESAMPLE_OCCLUSION_LAYOUT);
  const spec = domeResamplePipeline(targetFormat);
  const occlusionSpec = domeResampleOcclusionPipeline(occlusionFormat);

  function drawOcclusion(pass: GPURenderPassEncoder, faceMasks: GPUTextureView): void {
    pass.setPipeline(pipeline(device, occlusionSpec));
    pass.setBindGroup(
      0,
      device.createBindGroup({
        label: 'domeResample-occlusion-bg',
        layout: occlusionLayout,
        entries: [{ binding: 0, resource: faceMasks }],
      }),
    );
    pass.draw(3);
  }

  function draw(pass: GPURenderPassEncoder, faces: GPUTextureView): void {
    const bindGroup = device.createBindGroup({
      label: 'domeResample-bg',
      layout: resampleLayout,
      entries: [
        { binding: 0, resource: faces },
        { binding: 1, resource: sampler },
      ],
    });
    pass.setPipeline(pipeline(device, spec));
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
  }

  function destroy(): void {}

  const renderer: DomeResampleRenderer = {
    label: 'domeResampleRenderer',
    draw,
    drawOcclusion,
    pipelineSpecs: [spec],
    occlusion: rendererFacet('domeResampleOcclusion', [occlusionSpec]),
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}

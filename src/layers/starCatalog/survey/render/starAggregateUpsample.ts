/**
 * starAggregateUpsample — fullscreen pass that upsamples the low-resolution
 * survey-star aggregate offscreen and additively blends it into the HDR
 * target, re-applying the star pass's hue-preserving knee to the summed
 * aggregate field on the way.
 *
 * ### Why a sibling of `additiveUpsample` rather than another of its instances
 *
 * The two passes share their whole shape — a linear-sampled fullscreen blit of
 * a low-res offscreen, additive into HDR — but differ in the fragment math:
 * `additiveUpsample` is a 4-tap low-pass blit that reconstructs its source
 * unchanged, while this one is a single-tap composite that knees the SUMMED
 * scalar (carried in the offscreen alpha; see the shader). Folding both into one
 * parameterised factory would thread a "which fragment shader" discriminant
 * through a one-shape helper for no reuse win — two thin sibling factories keep
 * each single-purpose, the same reasoning `additiveUpsample`'s header states.
 *
 * ### Why additive blend + a linear sampler
 *
 * The aggregate stream draws into the offscreen with one/one additive on both
 * colour and alpha, so the offscreen holds the additive sum of every aggregate
 * glow. Sampling it with a `'linear'` sampler upscales the low-frequency glow
 * haze for free, and the additive blend adds the knee'd result into HDR exactly
 * as if the aggregate glows had been knee'd and drawn straight into it. Both are
 * load-bearing — swapping the blend to opaque, or the knee's placement, breaks
 * the LOD-symmetry the split exists to restore.
 */

import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  STAR_AGGREGATE_UPSAMPLE_LAYOUT,
  starAggregateUpsamplePipeline,
} from './starAggregateUpsamplePipelines';
import type { StarAggregateUpsample } from '../@types/StarAggregateUpsample';

export async function createStarAggregateUpsample(
  device: GPUDevice,
  hdrFormat: GPUTextureFormat,
): Promise<StarAggregateUpsample> {
  // Linear sampler — the free 2x bilinear upscale of the low-frequency glow haze.
  const sampler = device.createSampler({
    label: 'starAggregateUpsample-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const pipeline = await renderPipeline(device, starAggregateUpsamplePipeline(hdrFormat));

  return {
    draw(pass: GPURenderPassEncoder, lowResView: GPUTextureView): void {
      // Bind group rebuilt per draw because the low-res view is recreated on
      // every renderTargets.reconcile(). One alloc per frame is negligible against
      // the fullscreen composite it carries.
      const bindGroup = device.createBindGroup({
        label: 'starAggregateUpsample-bg',
        layout: bindGroupLayout(device, STAR_AGGREGATE_UPSAMPLE_LAYOUT),
        entries: [
          { binding: 0, resource: lowResView },
          { binding: 1, resource: sampler },
        ],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3, 1, 0, 0);
    },
    pipelineSpecs: () => [starAggregateUpsamplePipeline(hdrFormat)],
    destroy(): void {
      // No GPUTexture / GPUBuffer to release — sampler + pipeline +
      // bind-group-layout are GC'd when their last reference drops. Present for
      // teardown-shape symmetry with the other GPU-resource owners.
    },
  };
}

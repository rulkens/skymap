import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import type { ExtinctedUpsampleRenderer } from '../../../../../@types/rendering/ExtinctedUpsampleRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { UPSAMPLE_SAMPLER } from './samplers/upsampleSampler';
import { extinctedUpsamplePipeline } from './pipelines/extinctedUpsamplePipeline';

/**
 * extinctedUpsampleRenderer — `additiveUpsampleRenderer`'s blit (same vertex stage, low-pass,
 * sampler and additive blend; its header holds the contract) with the dust's full column applied
 * per pixel in `additiveUpsample/extinctedFragment.wesl`. A sibling rather than a flag on that
 * factory, so a glow the dust must not dim can never be handed an extinction group; a view with
 * no dust row draws that plain factory's renderer instead.
 */
export function createExtinctedUpsampleRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): ExtinctedUpsampleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'extinctedUpsample',
      pipelines: { upsample: extinctedUpsamplePipeline(opts) },
      resources: {
        sampler: UPSAMPLE_SAMPLER,
        extinctionKRgb: uniformBuffer(16), // vec3f is 12 bytes; a uniform binding rounds up to 16
      },
    }),
  );
}

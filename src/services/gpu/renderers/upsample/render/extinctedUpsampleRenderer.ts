import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import type { UpsampleRenderer } from '../../../../../@types/rendering/UpsampleRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { UPSAMPLE_SAMPLER } from './samplers/upsampleSampler';
import { extinctedUpsamplePipeline } from './pipelines/extinctedUpsamplePipeline';

/**
 * extinctedUpsampleRenderer — `additiveUpsampleRenderer`'s blit (same vertex stage, low-pass,
 * sampler and additive blend; its header holds the contract) with the dust's full column applied
 * per pixel in `additiveUpsample/extinctedFragment.wesl`. A sibling rather than a flag on that
 * factory, so a glow the dust must not dim can never be handed an extinction group.
 */
export function createExtinctedUpsampleRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): UpsampleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'extinctedUpsample',
      pipelines: { upsample: extinctedUpsamplePipeline(opts) },
      resources: { sampler: UPSAMPLE_SAMPLER },
    }),
  );
}

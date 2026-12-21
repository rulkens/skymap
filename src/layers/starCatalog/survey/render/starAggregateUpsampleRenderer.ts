/**
 * starAggregateUpsampleRenderer — upsamples the low-res survey-star aggregate offscreen and
 * adds it into HDR, re-applying the star pass's hue-preserving knee to the SUMMED field (the
 * scalar rides the offscreen alpha; see the shader). The twin of `additiveUpsample`: same
 * shape, different fragment, so it shares `UpsampleDef` and `drawUpsample`. The knee's
 * placement and the additive blend are what restore LOD symmetry; neither is a default.
 */

import type { TargetFormatOptions } from '../../../../@types/rendering/TargetFormatOptions';
import type { UpsampleRenderer } from '../../../../@types/rendering/UpsampleRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { UPSAMPLE_SAMPLER } from '../../../../services/gpu/renderers/upsample/render/samplers/upsampleSampler';
import { starAggregateUpsamplePipeline } from './pipelines/starAggregateUpsamplePipeline';

export function createStarAggregateUpsampleRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): UpsampleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'starAggregateUpsample',
      pipelines: { upsample: starAggregateUpsamplePipeline(opts) },
      resources: { sampler: UPSAMPLE_SAMPLER },
    }),
  );
}

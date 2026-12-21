/**
 * additiveUpsampleRenderer — a 4-tap low-pass blit of a reduced-res offscreen, added into an
 * `rgba16float` HDR target. It knows nothing of what the offscreen holds; the caller must
 * satisfy two facts: the offscreen was drawn one/one additive on colour AND alpha (so it holds
 * a per-fragment sum, not an order-dependent composite), and the summed signal is bandlimited
 * for its resolution. Then upsampling the sum equals drawing every contributor into HDR.
 */

import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import type { UpsampleRenderer } from '../../../../../@types/rendering/UpsampleRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { UPSAMPLE_SAMPLER } from '../data/upsampleSampler.constants';
import { additiveUpsamplePipeline } from './pipelines/additiveUpsamplePipeline';

export function createAdditiveUpsampleRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): UpsampleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'additiveUpsample',
      specs: { upsample: additiveUpsamplePipeline(opts) },
      resources: { sampler: UPSAMPLE_SAMPLER },
    }),
  );
}

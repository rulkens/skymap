import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { UpsampleDef } from '../../../../../../@types/rendering/UpsampleDef';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

/**
 * Blit `srcView` into the open HDR pass.
 */
export const drawUpsample: DrawFn<UpsampleDef, [srcView: GPUTextureView]> = (
  pass,
  upsample,
  srcView,
) => {
  const { device, pipelines, resources } = upsample;
  drawFullscreen(
    pass,
    pipelines.upsample,
    bindGroup(device, UPSAMPLE_LAYOUT, {
      offscreenTex: srcView,
      offscreenSampler: resources.sampler,
    }),
  );
};

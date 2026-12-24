import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ExtinctedUpsampleDef } from '../../../../../../@types/rendering/ExtinctedUpsampleDef';
import type { ExtinctionInput } from '../../../../../../@types/rendering/ExtinctionInput';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { writeExtinctionKRgb } from '../../../../../../utils/gpu/writeExtinctionKRgb';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { EXTINCTED_UPSAMPLE_LAYOUT } from '../layouts/extinctedUpsampleLayout';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

/**
 * Blit `srcView` into the open HDR pass, dimmed by the dust column of `extinction`. A view with
 * no row draws `drawUpsample` instead.
 */
export const drawExtinctedUpsample: DrawFn<
  ExtinctedUpsampleDef,
  [srcView: GPUTextureView, extinction: ExtinctionInput]
> = (pass, upsample, srcView, extinction) => {
  const { device, pipelines, resources } = upsample;
  // Every call writes the same bytes within a frame, so several composites per frame are safe.
  writeExtinctionKRgb(device, resources.extinctionKRgb, extinction.kRgb);
  pass.setBindGroup(
    1,
    bindGroup(device, EXTINCTED_UPSAMPLE_LAYOUT, {
      extinctionRow: extinction.row,
      extinctionKRgb: resources.extinctionKRgb,
    }),
  );
  drawFullscreen(
    pass,
    pipelines.upsample,
    bindGroup(device, UPSAMPLE_LAYOUT, {
      offscreenTex: srcView,
      offscreenSampler: resources.sampler,
    }),
  );
};

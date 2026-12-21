import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { UpsampleDef } from '../../../../../../@types/rendering/UpsampleDef';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

/**
 * Blit `srcView` into the open HDR pass, dimmed by the dust column `extinction` binds
 * (`extinctionBindGroup`); the τ = 0 placeholder leaves the plain blit.
 */
export const drawExtinctedUpsample: DrawFn<
  UpsampleDef,
  [srcView: GPUTextureView, extinction: GPUBindGroup]
> = (pass, upsample, srcView, extinction) => {
  const { device, pipelines, resources } = upsample;
  pass.setBindGroup(1, extinction);
  drawFullscreen(
    pass,
    pipelines.upsample,
    bindGroup(device, UPSAMPLE_LAYOUT, {
      offscreenTex: srcView,
      offscreenSampler: resources.sampler,
    }),
  );
};

import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../../@types/rendering/UpsampleDef';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

/**
 * Blit `srcView` into the open HDR pass. The bind group is rebuilt per draw: the view is
 * recreated on every `renderTargets.reconcile()`, and a cached group would bind a destroyed one.
 */
export function drawUpsample(
  pass: GPURenderPassEncoder,
  upsample: Ready<UpsampleDef>,
  srcView: GPUTextureView,
): void {
  const { device, pipelines, resources } = upsample;
  const bindGroup = device.createBindGroup({
    label: 'upsample-bg',
    layout: bindGroupLayout(device, UPSAMPLE_LAYOUT),
    entries: [
      { binding: 0, resource: srcView },
      { binding: 1, resource: resources.sampler },
    ],
  });
  drawFullscreen(pass, pipelines.upsample, bindGroup);
}

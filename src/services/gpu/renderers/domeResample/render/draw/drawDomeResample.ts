import type { DomeResampleDef } from '../../../../../../@types/rendering/DomeResampleDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { DOME_RESAMPLE_LAYOUT } from '../layouts/domeResampleLayout';

/**
 * Resample the dome's colour faces into the current target. `faces` is the whole `dome-cube`
 * row, a `2d-array` view over its 5 layers; the bind group is rebuilt per draw because a cached
 * one could bind a view `reconcile()` replaced.
 */
export function drawDomeResample(
  pass: GPURenderPassEncoder,
  dome: Ready<DomeResampleDef>,
  faces: GPUTextureView,
): void {
  const { device, pipelines, resources } = dome;
  const bindGroup = device.createBindGroup({
    label: 'domeResample-bg',
    layout: bindGroupLayout(device, DOME_RESAMPLE_LAYOUT),
    entries: [
      { binding: 0, resource: faces },
      { binding: 1, resource: resources.sampler },
    ],
  });
  drawFullscreen(pass, pipelines.colour, bindGroup);
}

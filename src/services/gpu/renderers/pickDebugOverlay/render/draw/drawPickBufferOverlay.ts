import type { PickDebugOverlayDef } from '../../../../../../@types/rendering/PickDebugOverlayDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { PICK_DEBUG_OVERLAY_DIM_CODE_SCRATCH } from '../../data/pickDebugOverlayDimCodeScratch';
import { PICK_DEBUG_OVERLAY_LAYOUT } from '../layouts/pickDebugOverlayLayout';

/**
 * Overlay the pick texture on the open swap-chain pass (loadOp 'load': the tone-mapped frame
 * shows through). `dimCode` is the pick code drawn dimmed, the Gaia survey's: a dense cloud
 * that would drown the sparse sources. The bind group is rebuilt per draw because the pick
 * texture is recreated on canvas resize.
 */
export function drawPickBufferOverlay(
  pass: GPURenderPassEncoder,
  overlay: Ready<PickDebugOverlayDef>,
  pickView: GPUTextureView,
  dimCode: number,
): void {
  const { device, pipelines, resources } = overlay;
  PICK_DEBUG_OVERLAY_DIM_CODE_SCRATCH[0] = dimCode;
  device.queue.writeBuffer(resources.dimCode, 0, PICK_DEBUG_OVERLAY_DIM_CODE_SCRATCH);
  const bindGroup = device.createBindGroup({
    label: 'pickDebugOverlay-bg',
    layout: bindGroupLayout(device, PICK_DEBUG_OVERLAY_LAYOUT),
    entries: [
      { binding: 0, resource: pickView },
      { binding: 1, resource: { buffer: resources.dimCode } },
    ],
  });
  drawFullscreen(pass, pipelines.overlay, bindGroup);
}

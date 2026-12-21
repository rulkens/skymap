import type { PickDebugOverlayDef } from '../../../../../../@types/rendering/PickDebugOverlayDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { PICK_DEBUG_OVERLAY_LAYOUT } from '../layouts/pickDebugOverlayLayout';

/**
 * Overlay the pick texture on the open swap-chain pass (loadOp 'load': the tone-mapped frame
 * shows through). `dimCode` is the pick code drawn dimmed, the Gaia survey's: a dense cloud
 * that would drown the sparse sources.
 */
export const drawPickBufferOverlay: DrawFn<
  PickDebugOverlayDef,
  [pickView: GPUTextureView, dimCode: number]
> = (pass, overlay, pickView, dimCode) => {
  const { device, pipelines, resources } = overlay;
  device.queue.writeBuffer(resources.dimCode, 0, new Uint32Array([dimCode]));
  drawFullscreen(
    pass,
    pipelines.overlay,
    bindGroup(device, PICK_DEBUG_OVERLAY_LAYOUT, { pickTex: pickView, dimCode: resources.dimCode }),
  );
};

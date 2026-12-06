import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../../@types/engine/frame/SlabView';
import type { StarCatalogRenderer } from '../../survey/@types/StarCatalogRenderer';
import type { OctreeDrawStream } from '../../../../@types/octree/OctreeDrawStream';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { starFocusRelCam } from './starFocusRelCam';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';

/**
 * Draw one stream of the frame's GPU cut into a view. A sky-cubemap face
 * shares the frame's eye and scalars but reads the capture cut (every
 * direction, no fade).
 */
export function drawStarCut(
  renderer: StarCatalogRenderer,
  pass: GPURenderPassEncoder,
  view: SlabView,
  ctx: FrameView,
  stream: OctreeDrawStream,
  extinction: GPUBindGroup,
): void {
  const inputs = renderer.getFrameCut();
  if (inputs === null) return;
  const capture = ctx.viewKind === 'capture';
  // About the CUT's origin, not this view's eye: identical for every source,
  // the only safe use of the renderer's one camera uniform per view slot.
  const vp = narrowMat4(rebaseViewProj(view.slab.vp, inputs.cut.originMpc));
  const focus = starFocusRelCam(ctx.snapshot.focus, inputs.cut.originMpc);
  // This view's own pixels per radian, scaled to a target spanning the same
  // frustum in fewer rows (the aggregate stream's low-res offscreen).
  const pxPerRad = ctx.drawPxPerRad * (view.viewportPx[1] / ctx.canvasSize.height);
  for (const { source } of inputs.cut.sources) {
    renderer.drawCut(pass, {
      source,
      stream,
      capture,
      vp,
      viewportPx: view.viewportPx,
      pxPerRad,
      sizePx: inputs.sizePx,
      brightness: inputs.brightness,
      glowOverlap: inputs.glowOverlap,
      aggregateIntensityCap: inputs.aggregateIntensityCap,
      focus,
      viewSlot: ctx.viewSlot,
      extinction,
    });
  }
}

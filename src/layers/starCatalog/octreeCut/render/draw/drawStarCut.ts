import type { FrameView } from '../../../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../@types/engine/frame/SlabView';
import type { OctreeDrawStream } from '../../@types/OctreeDrawStream';
import type { Ready } from '../../../../../@types/rendering/Ready';
import { rebaseViewProj } from '../../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import { drawStarCutStream } from '../../../survey/render/draw/drawStarCutStream';
import type { StarCutFrame } from '../../@types/StarCutFrame';
import { submitStarCaptureCut } from '../../utils/submitStarCaptureCut';
import { starFocusRelCam } from '../starFocusRelCam';

/**
 * Draw one stream of the frame's GPU cut into a view. A sky-cubemap face shares the frame's eye
 * and scalars but reads the capture cut (every direction, no fade), submitted by its first face.
 */
export function drawStarCut(
  pass: GPURenderPassEncoder,
  star: Ready<StarCatalogDef>,
  frame: StarCutFrame,
  view: SlabView,
  ctx: FrameView,
  stream: OctreeDrawStream,
): void {
  const { inputs } = frame;
  if (inputs === null) return;
  const capture = ctx.viewKind === 'capture';
  if (capture) submitStarCaptureCut(star, frame);
  // About the CUT's origin, not this view's eye: identical for every source,
  // the only safe use of the renderer's one camera uniform per view slot.
  const vp = narrowMat4(rebaseViewProj(view.slab.vp, inputs.cut.originMpc));
  const focus = starFocusRelCam(ctx.snapshot.focus, inputs.cut.originMpc);
  // This view's own pixels per radian, scaled to a target spanning the same
  // frustum in fewer rows (the aggregate stream's low-res offscreen).
  const pxPerRad = ctx.drawPxPerRad * (view.viewportPx[1] / ctx.canvasSize.height);
  for (const { source } of inputs.cut.sources) {
    drawStarCutStream(pass, star, {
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
    });
  }
}

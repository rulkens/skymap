import type { FrameView } from '../../@types/engine/frame/FrameView';
import type { StillAnchor } from '../../@types/engine/frame/StillAnchor';

/** The anchor `stillFramesOf` judges the next frame against: the view where its still run began,
 *  so a sub-threshold drift still adds up to a restart; a view that just moved starts a new run. */
export function stillAnchorOf(
  anchor: StillAnchor | undefined,
  view: Pick<FrameView, 'vp' | 'drawCamPos' | 'canvasSize' | 'stillFrames'>,
): StillAnchor {
  const from = anchor === undefined || view.stillFrames === 0 ? view : anchor;
  return {
    vp: from.vp,
    drawCamPos: from.drawCamPos,
    canvasSize: from.canvasSize,
    stillFrames: view.stillFrames,
  };
}

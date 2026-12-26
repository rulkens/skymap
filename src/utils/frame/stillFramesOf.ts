import type { FrameView } from '../../@types/engine/frame/FrameView';
import type { StillAnchor } from '../../@types/engine/frame/StillAnchor';

/**
 * Frames since a view last visibly moved: `anchor.stillFrames + 1` while the size is unchanged and
 * nothing the view draws has shifted more than STILL_SHIFT_PX on screen since `anchor`, else 0.
 * Not exact `vp` equality: a camera riding a moving body (a followed Earth, a body arm) re-rounds
 * the f32 translation column every few frames, so the eye's travel is judged as parallax instead.
 */

// A running mean smeared by under a quarter pixel is indistinguishable from a restarted one.
const STILL_SHIFT_PX = 0.25;
// 1 pc: eye travel is priced as parallax on content this far away. A body the camera rides
// travels with it and redraws every frame anyway; nothing a still reader accumulates sits nearer.
const PARALLAX_FLOOR_MPC = 1e-6;

export function stillFramesOf(
  anchor: StillAnchor | undefined,
  view: Pick<FrameView, 'vp' | 'drawCamPos' | 'canvasSize' | 'drawPxPerRad'>,
): number {
  if (anchor === undefined) return 0;
  const { width, height } = view.canvasSize;
  if (anchor.canvasSize.width !== width || anchor.canvasSize.height !== height) return 0;
  // Columns 0–2 of vp are projection × rotation, free of the eye's position. A change of |d| in
  // the clip-x row moves a ray at unit depth by |d| · width / 2 px: turns, rolls, frustum edits.
  const rowShift = (row: number): number =>
    Math.hypot(
      view.vp[row]! - anchor.vp[row]!,
      view.vp[4 + row]! - anchor.vp[4 + row]!,
      view.vp[8 + row]! - anchor.vp[8 + row]!,
    );
  const turnPx = Math.max((rowShift(0) * width) / 2, (rowShift(1) * height) / 2);
  const travelMpc = Math.hypot(
    view.drawCamPos[0] - anchor.drawCamPos[0],
    view.drawCamPos[1] - anchor.drawCamPos[1],
    view.drawCamPos[2] - anchor.drawCamPos[2],
  );
  const travelPx = (travelMpc / PARALLAX_FLOOR_MPC) * view.drawPxPerRad;
  return turnPx + travelPx <= STILL_SHIFT_PX ? anchor.stillFrames + 1 : 0;
}

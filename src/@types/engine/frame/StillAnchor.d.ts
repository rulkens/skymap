import type { FrameView } from './FrameView';

/** A view as it was when its still run began, with the run's length so far: what `stillFramesOf`
 *  judges the next frame against. Picked fields only, so it never pins a frame's snapshot. */
export type StillAnchor = Pick<FrameView, 'vp' | 'drawCamPos' | 'canvasSize' | 'stillFrames'>;

import type { ScreenRectPx } from '../../../../src/@types/rendering/ScreenRectPx';

/** The screen the layout fills: the eye's silhouette to keep text off, and the text's height. */
export type LayoutFrame = {
  /** What the panel leaves of the canvas; text, leaders and their dots stay inside it. */
  readonly boundsPx: ScreenRectPx;
  readonly centrePx: readonly [number, number];
  /** 0 when the camera is inside the eye, which then fills the view. */
  readonly silhouetteRadiusPx: number;
  readonly lineHeightPx: number;
  /** Kept between the silhouette and a text, an anchor and its text, and the frame's edge and a text. */
  readonly padPx: number;
  /** Between a text's edge and the start of its leader. */
  readonly leaderGapPx: number;
  /** The cut face as the camera sees it, a convex outline in px; null when no cut face is in view. */
  readonly cutFacePx: readonly (readonly [number, number])[] | null;
};

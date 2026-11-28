import type { PxRect } from './PxRect';

/** The screen the layout fills: the eye's silhouette to stay outside of, and the text's height. */
export type LayoutFrame = {
  readonly sizePx: readonly [number, number];
  readonly centrePx: readonly [number, number];
  /** Anchors left of this x go to the left column and the rest to the right: the front of the eye, so a leader seldom crosses the iris. */
  readonly splitXPx: number;
  readonly silhouetteRadiusPx: number;
  readonly lineHeightPx: number;
  /** Kept between the silhouette and a column, and between the frame's edge and a label. */
  readonly padPx: number;
  /** The panel over the canvas, which no label may sit under; null when it is hidden. */
  readonly avoidPx: PxRect | null;
};

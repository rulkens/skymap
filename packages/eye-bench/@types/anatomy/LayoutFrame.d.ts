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
  /** The cut face as the camera sees it, a convex outline in px; null when no cut face is in view. */
  readonly cutFacePx: readonly (readonly [number, number])[] | null;
};

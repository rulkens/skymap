/** One candidate anchor of a label as the layout sees it: visible and on screen this frame. */
export type LayoutAnchor = {
  /** Its index in the part's own candidate list, stable across frames. */
  readonly index: number;
  readonly px: readonly [number, number];
  /** 0 to 1: how squarely the camera sees it (`facingAlpha`); a grazing one reads worse. */
  readonly facing: number;
};

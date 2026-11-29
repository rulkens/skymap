import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** A see-through stretch of the retina in front of a path through it, along the line of sight
 *  (shaders/eye/tissueWindow.wesl): the surfaces within `openMm` of it (the top, a cut's section)
 *  keep `glass` of their opacity, all of it again from `closedMm` out; the inner layers' faces are
 *  clear within `clearMm`, a faint `glass` sheet inside the window. It runs only `behindMm` past the
 *  path; the pigment epithelium and what lies under it never open, the floor. Eye-frame mm. */
export type EyeTissueWindow = {
  /** 2 to `TISSUE_WINDOW_MAX_POINTS` points, joined in order. */
  readonly pathMm: readonly Readonly<Vec3>[];
  readonly openMm: number;
  readonly closedMm: number;
  readonly clearMm: number;
  readonly behindMm: number;
  /** The opacity the tissue keeps where the window is open: 0 clear, 1 unchanged. */
  readonly glass: number;
  /** CANDIDATE: the window's tissue stays in the opaque pass on a share of each pixel's samples (a
   * screen door), not blended in a second draw after the host's; absent, blended. */
  readonly screenDoor?: boolean;
};

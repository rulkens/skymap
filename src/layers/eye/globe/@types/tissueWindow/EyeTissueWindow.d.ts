import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** A stretch of the retina in front of a path through it, along the line of sight, left undrawn
 *  (shaders/eye/tissueWindow.wesl): the surfaces within `openMm` of it (the top, a cut's section),
 *  the top easing to the floor's look over `rimMm` past that; the inner layers' faces within
 *  `clearMm`. It runs only `behindMm` past the path; the pigment epithelium and what lies under
 *  it never open, the floor. Eye-frame mm. */
export type EyeTissueWindow = {
  /** 2 to `TISSUE_WINDOW_MAX_POINTS` points, joined in order. */
  readonly pathMm: readonly Readonly<Vec3>[];
  readonly openMm: number;
  readonly rimMm: number;
  readonly clearMm: number;
  readonly behindMm: number;
};

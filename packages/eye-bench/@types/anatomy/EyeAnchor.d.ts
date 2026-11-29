import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** A point on a part, eye millimetres, with the unit direction a viewer must be on the side of
 * to see it: the surface normal, or the optical axis for what is seen through the cornea. */
export type EyeAnchor = {
  readonly at: Vec3;
  readonly normal: Vec3;
  /** True for what lies behind the cornea: its on-screen place is where the cornea shows it, not its straight projection. */
  readonly behindCornea?: true;
  /** True for a point of the cut face: on the plane, in neither half, its normal the plane's toward the removed half. */
  readonly onCut?: true;
};

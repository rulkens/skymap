import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** A cut plane about the eye centre: the half where dot(normal, p − centre) > offsetMm is removed.
 * Centred so a swing between axes turns the plane through the eye, not round the frame's origin. */
export type CutPose = {
  /** Unit length. */
  readonly normal: Readonly<Vec3>;
  readonly offsetMm: number;
};

import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** A point on the model's smooth retina ellipsoid and the unit normal there toward the vitreous. */
export type EyeRetinaWallFrame = {
  readonly pointMm: Vec3;
  readonly inward: Vec3;
};

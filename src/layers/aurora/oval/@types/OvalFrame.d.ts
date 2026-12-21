import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/**
 * One hemisphere's auroral oval as a polar chart, in Earth's body-fixed axes: `centre` is the
 * oval's middle on the unit sphere, `east` and `north` span the tangent plane there. A point's
 * chart position is its great-circle distance from `centre` (as km on the ground sphere) and its
 * azimuth `atan2(p . north, p . east)`.
 */
export type OvalFrame = {
  readonly centre: Vec3;
  readonly east: Vec3;
  readonly north: Vec3;
};

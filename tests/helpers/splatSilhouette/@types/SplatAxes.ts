import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';

/** `SplatAxes` in `lib/splatSilhouette.wesl`: the view axes through the inverse Cholesky factor; |axis|² is the variance along it. */
export type SplatAxes = { right: Vec3; up: Vec3; forward: Vec3 };

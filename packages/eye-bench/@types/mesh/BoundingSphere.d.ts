import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** A sphere round a set of points: their centroid and the farthest one's distance from it. */
export type BoundingSphere = {
  readonly centre: Vec3;
  readonly radius: number;
};

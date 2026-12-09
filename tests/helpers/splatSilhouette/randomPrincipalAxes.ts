import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { cross3 } from '../../../packages/shared/src/utils/math/cross3';
import { normalize3 } from '../../../packages/shared/src/utils/math/normalize3';
import { uniformInSphere } from '../../../src/utils/random/uniformInSphere';

/**
 * A random ellipsoid as three orthonormal principal axes scaled by their
 * sigmas: the columns of its square root. The largest sigma is 1, the other
 * two fall anywhere down to 0.01.
 */
export function randomPrincipalAxes(random: () => number): [Vec3, Vec3, Vec3] {
  const first = normalize3(uniformInSphere(random));
  const second = normalize3(cross3(first, uniformInSphere(random)));
  const third = cross3(first, second);
  const sigmas = [1, 10 ** (-2 * random()), 10 ** (-2 * random())];
  return [first, second, third].map((axis, i) => axis.map((v) => v * sigmas[i]!) as Vec3) as [
    Vec3,
    Vec3,
    Vec3,
  ];
}

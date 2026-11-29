import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

const det3 = (a: number[], b: number[], c: number[]): number =>
  a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
  a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
  a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!);

/** The camera's place in the frame a column-major `clipFromFrame` reads: the one point clip x, y
 * and w all send to zero (a lens shift only adds w to x and y, so it keeps that point). Solved in
 * f64 by Cramer's rule, so it needs no view or pose beside the matrix the GPU draws with. */
export function cameraFromClip(m: ArrayLike<number>): Vec3 {
  const rows = [0, 1, 3].map((r) => [m[r]!, m[4 + r]!, m[8 + r]!, m[12 + r]!]);
  const swapped = (i: number) =>
    rows.map((r) => r.slice(0, 3).map((v, j) => (j === i ? -r[3]! : v)));
  const det = det3(rows[0]!, rows[1]!, rows[2]!);
  const solve = (i: number) => {
    const [a, b, c] = swapped(i);
    return det3(a!, b!, c!) / det;
  };
  return [solve(0), solve(1), solve(2)];
}

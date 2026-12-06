/** Equatorial Cartesian → galactic Cartesian (any unit): `galToEq`'s inverse, its transpose. */
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { GAL_TO_EQ_MATRIX } from '../../../src/data/superGalacticTransform';
import { applyMat3 } from './applyMat3';
import { transpose3 } from './transpose3';

const EQ_TO_GAL = transpose3(GAL_TO_EQ_MATRIX);

export function eqToGal(v: Readonly<Vec3>): Vec3 {
  return applyMat3(EQ_TO_GAL, [v[0], v[1], v[2]]);
}

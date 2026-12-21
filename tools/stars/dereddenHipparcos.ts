import { HIPPARCOS_EXTINCTION_PER_AV as K } from './data/hipparcosExtinctionPerAv';
import { dustColumnTau } from '../volumes/dust/dustColumnTau';
import { eqToGal } from '../utils/math/eqToGal';
import { EXTINCTION_BUILD_RV } from '../../src/data/rendering/extinctionBuildRv.constants';
import type { DustBricks } from '../@types/volumes/DustBricks';
import type { Vec3 } from '../../packages/shared/src/@types/math/Vec3';

/** [Hp, B−V] with the Sun-side dust column to `posEqPc` (equatorial pc) removed, as
 *  `dereddenGaia` does for Gaia rows; E(B−V) = A_V / R_V. */
export function dereddenHipparcos(
  dust: DustBricks,
  posEqPc: Readonly<Vec3>,
  hpMag: number,
  bv: number,
): [number, number] {
  const tau = dustColumnTau(dust, eqToGal(posEqPc));
  return [hpMag - tau * K.hp, bv - tau / EXTINCTION_BUILD_RV];
}

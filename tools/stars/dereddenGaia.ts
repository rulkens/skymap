import { GAIA_EXTINCTION_PER_AV as K } from './data/gaiaExtinctionPerAv';
import { dustColumnTau } from '../volumes/dust/dustColumnTau';
import { eqToGal } from '../utils/math/eqToGal';
import type { DustBricks } from '../@types/volumes/DustBricks';
import type { Vec3 } from '../../packages/shared/src/@types/math/Vec3';

/** [G, BP−RP] with the Sun-side dust column to `posEqPc` (equatorial pc, the world frame)
 *  removed, so the runtime's extinction is the only dimming the star sees (spec R2, R8). */
export function dereddenGaia(
  dust: DustBricks,
  posEqPc: Readonly<Vec3>,
  gMag: number,
  bpRp: number,
): [number, number] {
  const tau = dustColumnTau(dust, eqToGal(posEqPc));
  return [gMag - tau * K.g, bpRp - tau * K.bpRp];
}

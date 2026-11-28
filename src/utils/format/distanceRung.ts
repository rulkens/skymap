/**
 * The distance ladder: the unit an Mpc distance reads best in, so the number stays between 1 and
 * 1000 from the observable universe down to the fovea of an eye:
 *
 *     Gpc · Mpc · kpc · pc   (parsec family, ≥ 1 pc; carries its light-year decade)
 *     AU                     (solar-system scale, 1 AU … 1 pc)
 *     km · m                 (planetary surface and ground level)
 *     mm · µm                (anatomy: the eye, its retina)
 *
 * `formatDistance` adds the light-year half; a caller that wants the rung alone reads it here.
 */
import { SCALE_UNITS } from '../../data/scaleUnits';
import type { DistanceRung } from '../../@types/utils/DistanceRung';

export function distanceRung(mpc: number): DistanceRung {
  if (mpc >= 1000) return { value: mpc / 1000, unit: 'Gpc', lyUnit: 'Gly' };
  if (mpc >= 1) return { value: mpc, unit: 'Mpc', lyUnit: 'Mly' };
  if (mpc >= SCALE_UNITS.KPC_TO_MPC) {
    return { value: mpc / SCALE_UNITS.KPC_TO_MPC, unit: 'kpc', lyUnit: 'kly' };
  }
  if (mpc >= SCALE_UNITS.PC_TO_MPC) {
    return { value: mpc / SCALE_UNITS.PC_TO_MPC, unit: 'pc', lyUnit: 'ly' };
  }
  if (mpc >= SCALE_UNITS.AU_TO_MPC) return { value: mpc / SCALE_UNITS.AU_TO_MPC, unit: 'AU' };
  if (mpc >= SCALE_UNITS.KM_TO_MPC) return { value: mpc / SCALE_UNITS.KM_TO_MPC, unit: 'km' };
  // Tested on the value, not on mpc, so a rung's value never rounds to just under 1.
  const metres = (mpc / SCALE_UNITS.KM_TO_MPC) * 1000;
  if (metres >= 1) return { value: metres, unit: 'm' };
  if (metres >= 1e-3) return { value: metres * 1000, unit: 'mm' };
  return { value: metres * 1e6, unit: 'µm' };
}

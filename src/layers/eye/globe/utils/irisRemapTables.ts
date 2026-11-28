import type { IrisRemapTables } from '../@types/IrisRemapTables';
import type { PupilRemap } from '../@types/PupilRemap';
import {
  IRIS_PROFILE_BINS,
  IRIS_PROFILE_INNER_MM,
  IRIS_PROFILE_STEP_MM,
} from '../data/irisProfile.constants';
import { irisRestRadius } from './irisRestRadius';

/** The remap tabulated for the shader, once per draw: the measured profile (`irisProfileZ`, at the
 * fixed rest radii of irisProfile.constants.ts) read at each entry's rest radius, linear between
 * its entries and clamped past them, as the shader reads the result. */
export function irisRemapTables(irisProfileZ: Float32Array, remap: PupilRemap): IrisRemapTables {
  const stepMm = (remap.rootRadiusMm - remap.pupilRadiusMm) / (IRIS_PROFILE_BINS - 1);
  const restRadiusMm = Float32Array.from({ length: IRIS_PROFILE_BINS }, (_, i) =>
    irisRestRadius(remap.pupilRadiusMm + i * stepMm, remap),
  );
  const profileZ = restRadiusMm.map((rest) => {
    const along = Math.min(
      IRIS_PROFILE_BINS - 1,
      Math.max(0, (rest - IRIS_PROFILE_INNER_MM) / IRIS_PROFILE_STEP_MM),
    );
    const lower = Math.min(Math.floor(along), IRIS_PROFILE_BINS - 2);
    return (
      irisProfileZ[lower]! + (along - lower) * (irisProfileZ[lower + 1]! - irisProfileZ[lower]!)
    );
  });
  return { profileZ, restRadiusMm, entriesPerMm: 1 / stepMm };
}

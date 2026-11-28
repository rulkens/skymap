import { irisRestRadius } from '../../../../../src/layers/eye/globe/utils/irisRestRadius';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import { PUPIL_RADIUS_REST_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';

const BISECTION_STEPS = 40;

/** Where the iris tissue that sat `restRadiusMm` from the axis at the rest pupil lies once the pupil
 * is `pupilMm`: the inverse of the renderer's own `irisRestRadius`, so an anchor follows the drawn tissue. */
export function dilatedIrisRadius(
  restRadiusMm: number,
  pupilMm: number,
  rootRadiusMm: number,
): number {
  const remap = pupilRemap(pupilMm, rootRadiusMm);
  const target = Math.min(rootRadiusMm, Math.max(PUPIL_RADIUS_REST_MM, restRadiusMm));
  let low = remap.pupilRadiusMm;
  let high = rootRadiusMm;
  for (let i = 0; i < BISECTION_STEPS; i++) {
    const mid = 0.5 * (low + high);
    if (irisRestRadius(mid, remap) < target) low = mid;
    else high = mid;
  }
  return 0.5 * (low + high);
}

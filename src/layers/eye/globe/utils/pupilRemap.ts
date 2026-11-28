import type { PupilRemap } from '../@types/PupilRemap';
import { IRIS_COLLARETTE_OUTER_MM } from '../data/irisCollaretteOuterMm.constant';
import { IRIS_PHOTO_SPAN_MM } from '../data/irisPhotoSpanMm.constant';
import { PUPIL_RADIUS_MAX_MM } from '../data/pupilRadiusMaxMm.constant';
import { PUPIL_RADIUS_MIN_MM } from '../data/pupilRadiusMinMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../data/pupilRadiusRestMm.constant';

/** The iris remap for a pupil radius (mm at the iris, clamped to the drawable range) on an iris
 * whose root is at `rootRadiusMm`. The hold follows the collarette (a photo radius, stretched
 * with the map onto the model) under the area-preserving map, so the pupillary zone keeps its
 * area and the ciliary zone alone takes up the change. */
export function pupilRemap(pupilRadiusMm: number, rootRadiusMm: number): PupilRemap {
  const pupil = Math.min(PUPIL_RADIUS_MAX_MM, Math.max(PUPIL_RADIUS_MIN_MM, pupilRadiusMm));
  const restMinusPupilSqMm2 = PUPIL_RADIUS_REST_MM ** 2 - pupil ** 2;
  const { inner, outer } = IRIS_PHOTO_SPAN_MM;
  const collarette =
    PUPIL_RADIUS_REST_MM +
    ((IRIS_COLLARETTE_OUTER_MM - inner) / (outer - inner)) * (rootRadiusMm - PUPIL_RADIUS_REST_MM);
  return {
    pupilRadiusMm: pupil,
    restMinusPupilSqMm2,
    holdRadiusMm: Math.sqrt(collarette ** 2 - restMinusPupilSqMm2),
    rootRadiusMm,
  };
}

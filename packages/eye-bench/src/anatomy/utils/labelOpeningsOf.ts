import type { EyeGeometry } from '../../../../../src/layers/eye/globe/@types/geometry/EyeGeometry';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { EYE_CENTRE_MM, GLOBE_RADIUS_MM } from '../../data/eyeBench.constants';

/**
 * The openings a label's sight line may pass. From outside the globe the pupil renders black, so
 * nothing seen only through it is labelled: the pupil is closed, at the plane of the rim's front so
 * the lens bulging into it is behind it too. From inside, the pupil is open as for the pick.
 */
export function labelOpeningsOf(
  margin: EyeGeometry['irisMargin'],
  pupilRadiusMm: number,
  clipPlane: EyeOpenings['clipPlane'],
  cameraMm: Readonly<Vec3>,
  shellRadiiMm: Float32Array,
): EyeOpenings {
  const inside =
    Math.hypot(
      cameraMm[0] - EYE_CENTRE_MM[0],
      cameraMm[1] - EYE_CENTRE_MM[1],
      cameraMm[2] - EYE_CENTRE_MM[2],
    ) < GLOBE_RADIUS_MM;
  return {
    shellRadiiMm,
    pupilZMm: margin.centreZMm + margin.tubeRadiusMm,
    pupilRadiusMm: inside ? pupilRadiusMm : 0,
    clipPlane,
  };
}

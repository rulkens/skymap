import { EYE_FOVEA_PIT } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import {
  RETINA_CENTRE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
} from '../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';
import { EYE_RETINA_PATCH_RADIUS_MM } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaPatchDisc.constants';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import type { EyeRay } from '../../../@types/pick/EyeRay';
import type { ViewTarget } from '../../../@types/camera/ViewTarget';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';

/** The globe's outer radius: its centre lies half the outer length behind the cornea apex. */
const GLOBE_RADIUS_MM = -EYE_CENTRE_MM[2];

/** What a double-click along `ray` asks for: the fovea when the ray meets the smooth retina within
 * the OCT patch of the pit and gets there unblocked (from inside the globe, through the pupil, or
 * in through the cut), else the whole eye when it meets the globe, else nothing. Analytic: the
 * cornea's refraction is ignored, a shift well inside the patch's 1.35 mm. */
export function doubleClickTargetOf(ray: EyeRay, openings: EyeOpenings): ViewTarget | null {
  const { origin: o, dir: d } = ray;
  const oc = [o[0] - EYE_CENTRE_MM[0], o[1] - EYE_CENTRE_MM[1], o[2] - EYE_CENTRE_MM[2]];
  const b = oc[0]! * d[0] + oc[1]! * d[1] + oc[2]! * d[2];
  const globeDisc = b * b - (oc[0]! ** 2 + oc[1]! ** 2 + oc[2]! ** 2 - GLOBE_RADIUS_MM ** 2);
  if (globeDisc < 0 || -b + Math.sqrt(globeDisc) < 0) return null;
  const entryT = -b - Math.sqrt(globeDisc);

  // The ellipsoid's far root, in coordinates where it is the unit sphere: where the ray meets the
  // back wall from inside or out.
  const p = [
    o[0] / RETINA_SEMI_AXIS_EQ_MM,
    o[1] / RETINA_SEMI_AXIS_EQ_MM,
    (o[2] - RETINA_CENTRE_Z_MM) / RETINA_SEMI_AXIS_Z_MM,
  ];
  const q = [
    d[0] / RETINA_SEMI_AXIS_EQ_MM,
    d[1] / RETINA_SEMI_AXIS_EQ_MM,
    d[2] / RETINA_SEMI_AXIS_Z_MM,
  ];
  const qq = q[0]! ** 2 + q[1]! ** 2 + q[2]! ** 2;
  const pq = p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const wallDisc = pq * pq - qq * (p[0]! ** 2 + p[1]! ** 2 + p[2]! ** 2 - 1);
  if (wallDisc < 0) return 'eye';
  const wallT = (-pq + Math.sqrt(wallDisc)) / qq;
  const hit = [o[0] + wallT * d[0], o[1] + wallT * d[1], o[2] + wallT * d[2]];
  const pit = EYE_FOVEA_PIT.pointMm;
  const offPit = Math.hypot(hit[0]! - pit[0], hit[1]! - pit[1], hit[2]! - pit[2]);
  if (wallT <= 0 || offPit > EYE_RETINA_PATCH_RADIUS_MM) return 'eye';

  if (entryT <= 0) return 'fovea';
  const pupilT = (openings.pupilZMm - o[2]) / d[2];
  const throughPupil =
    pupilT > 0 && Math.hypot(o[0] + pupilT * d[0], o[1] + pupilT * d[1]) < openings.pupilRadiusMm;
  const [nx, ny, nz, offset] = openings.clipPlane;
  const entry = [o[0] + entryT * d[0], o[1] + entryT * d[1], o[2] + entryT * d[2]];
  const throughCut = nx * entry[0]! + ny * entry[1]! + nz * entry[2]! > offset;
  return throughPupil || throughCut ? 'fovea' : 'eye';
}

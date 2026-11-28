import type { EyeRetinaWallFrame } from '../../@types/retinaOct/EyeRetinaWallFrame';
import {
  RETINA_CENTRE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
} from '../../data/retinaOct/eyeRetinaEllipsoid.constants';

/** The retina ellipsoid at polar angle `psiRad` from the back pole (about the ellipsoid's centre)
 *  and azimuth `phiRad` from +x toward +y: the retina maps' own coordinates (retinaFragment.wesl). */
export function retinaWallFrame(psiRad: number, phiRad: number): EyeRetinaWallFrame {
  const sinPsi = Math.sin(psiRad);
  const cosPsi = Math.cos(psiRad);
  const radius = 1 / Math.hypot(sinPsi / RETINA_SEMI_AXIS_EQ_MM, cosPsi / RETINA_SEMI_AXIS_Z_MM);
  const x = radius * sinPsi * Math.cos(phiRad);
  const y = radius * sinPsi * Math.sin(phiRad);
  const z = -radius * cosPsi;
  // The implicit surface's gradient, negated: toward the centre, into the vitreous.
  const gx = -x / RETINA_SEMI_AXIS_EQ_MM ** 2;
  const gy = -y / RETINA_SEMI_AXIS_EQ_MM ** 2;
  const gz = -z / RETINA_SEMI_AXIS_Z_MM ** 2;
  const size = Math.hypot(gx, gy, gz);
  return {
    pointMm: [x, y, RETINA_CENTRE_Z_MM + z],
    inward: [gx / size, gy / size, gz / size],
  };
}

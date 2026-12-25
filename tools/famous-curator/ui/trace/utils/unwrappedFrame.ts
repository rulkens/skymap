import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';
import { degToRad } from '../../../../../src/utils/math/degToRad';
import { UNWRAPPED_R_MAX } from '../data/unwrappedRMax.constant';
import { UNWRAPPED_R_MIN } from '../data/unwrappedRMin.constant';

/** Angle across, ln radius up: a logarithmic spiral is a straight line. */
export function unwrappedFrame(width: number, height: number, seamDeg: number): PanelFrame {
  const seam = degToRad(seamDeg);
  const span = Math.log(UNWRAPPED_R_MAX / UNWRAPPED_R_MIN);
  return {
    width,
    height,
    wrap: width,
    toPanel: (angle, radius) => [
      ((angle - seam) / (2 * Math.PI)) * width,
      height * (1 - Math.log(Math.max(radius, 1e-4) / UNWRAPPED_R_MIN) / span),
    ],
    fromPanel: (x, y, near) => ({
      angle: nearestAngle(seam + (x / width) * 2 * Math.PI, near),
      radius: UNWRAPPED_R_MIN * Math.exp((1 - y / height) * span),
    }),
  };
}

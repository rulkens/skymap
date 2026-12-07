import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ViewPose } from '../../../../@types/engine/ViewPose';

import { orbitEye } from '../orbitEye';

/**
 * eyeFixedPose — the orbit pose that looks along (az, el) from a fixed eye:
 * the target is put `dist` in front, so `orbitEye` lands back on `eye`. An
 * orbit camera turns about its target; this turns the head instead, which is
 * the motion the field's direction cache serves without rebuilding.
 */
export function eyeFixedPose(eye: Readonly<Vec3>, az: number, el: number, dist: number): ViewPose {
  const offset = orbitEye(az, el, dist, [0, 0, 0]);
  return { az, el, dist, target: [eye[0] - offset[0], eye[1] - offset[1], eye[2] - offset[2]] };
}

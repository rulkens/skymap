import { cross3 } from '../../../../shared/src/utils/math/cross3';
import { normalize3 } from '../../../../shared/src/utils/math/normalize3';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { dot3 } from '../../../../../src/utils/math/dot3';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;

/** A body pose as the bench's orbit: the same eye, view and roll. The orbit target is the point
 * of the view axis at the anchor's depth, the anchor itself for a pose that looks at it (a site's
 * pivot on a release). */
export function benchPoseOfBodyFixed(arm: BodyFixedPose): BenchPose {
  const eye = bodyFixedEyeM(arm);
  const b = arm.basisLocal;
  const right = [b[0], b[1], b[2]] as const;
  const f = [b[6], b[7], b[8]] as const;
  const a = arm.anchorLocalM;
  const depthM = dot3([a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]], f);
  const level = normalize3(cross3(f, [0, 1, 0]));
  const plumb = cross3(level, f);
  return {
    yawDeg: Math.atan2(-f[0], -f[2]) / DEG,
    pitchDeg: Math.asin(Math.min(1, Math.max(-1, -f[1]))) / DEG,
    rollDeg: Math.atan2(dot3(right, plumb), dot3(right, level)) / DEG,
    distMm: depthM * MM_PER_M,
    panMm: [
      (eye[0] + depthM * f[0]) * MM_PER_M,
      (eye[1] + depthM * f[1]) * MM_PER_M,
      (eye[2] + depthM * f[2]) * MM_PER_M,
    ],
  };
}

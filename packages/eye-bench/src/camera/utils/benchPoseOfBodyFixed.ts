import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import { BENCH_DIST_MIN_MM } from '../../data/eyeBench.constants';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;

/** A body pose as the bench's orbit, the same eye looking the same way (the orbit's +y up sets the
 * roll). The orbit target is the point on the view ray nearest the eye centre, so the orbit turns
 * the eye round itself; when that point is behind or at the camera, the anchor's depth. */
export function benchPoseOfBodyFixed(arm: BodyFixedPose): BenchPose {
  const eye = bodyFixedEyeM(arm);
  const b = arm.basisLocal;
  const f = [b[6], b[7], b[8]] as const;
  const a = arm.anchorLocalM;
  const nearestM = -(eye[0] * f[0] + eye[1] * f[1] + eye[2] * f[2]);
  const anchorM = (a[0] - eye[0]) * f[0] + (a[1] - eye[1]) * f[1] + (a[2] - eye[2]) * f[2];
  const t = nearestM * MM_PER_M >= BENCH_DIST_MIN_MM ? nearestM : anchorM;
  return {
    yawDeg: Math.atan2(-f[0], -f[2]) / DEG,
    pitchDeg: Math.asin(Math.min(1, Math.max(-1, -f[1]))) / DEG,
    distMm: t * MM_PER_M,
    panMm: [
      (eye[0] + t * f[0]) * MM_PER_M,
      (eye[1] + t * f[1]) * MM_PER_M,
      (eye[2] + t * f[2]) * MM_PER_M,
    ],
  };
}

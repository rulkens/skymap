import type { BenchPose } from '../../../@types/camera/BenchPose';
import { BENCH_DIST_MIN_MM } from '../../data/eyeBench.constants';

const DEG = Math.PI / 180;

/** The same camera, its orbit target moved along the view axis to the point nearest the eye's
 * centre, so a drag turns the eye round itself and never swings the camera out through its wall
 * (round a target on the retina it would). Unchanged when that point is not far enough ahead. */
export function benchPoseAboutCentre(pose: BenchPose): BenchPose {
  const [yaw, pitch] = [pose.yawDeg * DEG, pose.pitchDeg * DEG];
  // From the target toward the camera.
  const dir = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
  const eye = pose.panMm.map((mm, i) => mm + pose.distMm * dir[i]!);
  const distMm = eye[0]! * dir[0]! + eye[1]! * dir[1]! + eye[2]! * dir[2]!;
  if (distMm < BENCH_DIST_MIN_MM) return pose;
  return {
    ...pose,
    distMm,
    panMm: [eye[0]! - distMm * dir[0]!, eye[1]! - distMm * dir[1]!, eye[2]! - distMm * dir[2]!],
  };
}

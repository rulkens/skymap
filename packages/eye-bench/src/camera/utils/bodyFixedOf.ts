import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';

/** Either arm's camera in the eye's fixed frame: where it stands and how it is turned. */
export function bodyFixedOf(camera: BenchCamera): BodyFixedPose {
  return camera.arm === 'body'
    ? bodyFixedOfBenchPose(camera.pose)
    : sitePoseToBodyArm(camera.pose, siteFrameOf(camera.pose.siteId));
}

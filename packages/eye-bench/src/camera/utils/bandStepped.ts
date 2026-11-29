import { DEFAULT_CAMERA_TUNING } from '../../../../../src/data/camera/cameraTuning';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import { siteCameraArm } from '../arms/site/siteCameraArm';
import { sitePoseFromBodyArm } from '../arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { benchPoseAboutCentre } from './benchPoseAboutCentre';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';

/** The camera handed to the arm the band test picks, re-expressed there (the app's per-frame
 * engage / release); the same camera when it stays. A release lands the body arm where the
 * turntable stood, orbiting the eye's centre again. */
export function bandStepped(camera: BenchCamera, sites: readonly SiteFrame[]): BenchCamera {
  if (camera.arm === 'site') {
    const site = siteFrameOf(camera.pose.siteId);
    if (!siteCameraArm.release(camera.pose, site, DEFAULT_CAMERA_TUNING)) return camera;
    const pose = benchPoseOfBodyFixed(sitePoseToBodyArm(camera.pose, site));
    return { arm: 'body', pose: benchPoseAboutCentre(pose) };
  }
  const parent = bodyFixedOfBenchPose(camera.pose);
  const site = sites.find((row) => siteCameraArm.engage(parent, row, DEFAULT_CAMERA_TUNING));
  return site === undefined ? camera : { arm: 'site', pose: sitePoseFromBodyArm(parent, site) };
}

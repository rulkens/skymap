import { DEFAULT_CAMERA_TUNING } from '../../../../../src/data/camera/cameraTuning';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import { siteCameraArm } from '../arms/site/siteCameraArm';
import { sitePoseFromBodyArm } from '../arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { SITE_FRAMES } from '../data/siteFrames.constant';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';

/** The camera handed to the arm the band test picks, re-expressed there (the app's per-frame
 * engage / release); the same camera when it stays. `focusId` is the eye's or a site's id. */
export function bandStepped(camera: BenchCamera, focusId: string): BenchCamera {
  if (camera.arm === 'site') {
    const site = siteFrameOf(camera.pose.siteId);
    if (!siteCameraArm.release(camera.pose, focusId, site, DEFAULT_CAMERA_TUNING)) return camera;
    return { arm: 'body', pose: benchPoseOfBodyFixed(sitePoseToBodyArm(camera.pose, site)) };
  }
  const parent = bodyFixedOfBenchPose(camera.pose);
  const site = SITE_FRAMES.find((row) =>
    siteCameraArm.engage(parent, focusId, row, DEFAULT_CAMERA_TUNING),
  );
  return site === undefined ? camera : { arm: 'site', pose: sitePoseFromBodyArm(parent, site) };
}

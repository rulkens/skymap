import { DEFAULT_CAMERA_TUNING } from '../../../../../src/data/camera/cameraTuning';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { siteCameraArm } from '../arms/site/siteCameraArm';
import { sitePoseFromBodyArm } from '../arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { benchPoseAboutCentre } from './benchPoseAboutCentre';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';

/** The camera handed to the arm the band test picks, re-expressed there (the app's per-frame
 * engage / release); the same camera when it stays. On a turntable, a site reached `via` it takes
 * the camera inside its band (the cell from the fovea, about the same pivot). A release lands the
 * body arm where the turntable stood, orbiting the eye's centre again, and a site whose band it
 * stands in takes it there at once (the fovea, as the cell lets go): never the site that let go,
 * whose engage band lies inside its release. */
export function bandStepped(camera: BenchCamera, sites: readonly SiteFrame[]): BenchCamera {
  const engaged = (body: BenchPose): BenchCamera | undefined => {
    const parent = bodyFixedOfBenchPose(body);
    const site = sites.find((row) => siteCameraArm.engage(parent, row, DEFAULT_CAMERA_TUNING));
    return site === undefined
      ? undefined
      : { arm: 'site', pose: sitePoseFromBodyArm(parent, site) };
  };
  if (camera.arm === 'body') return engaged(camera.pose) ?? camera;
  const site = siteFrameOf(camera.pose.siteId);
  const turntable = sitePoseToBodyArm(camera.pose, site);
  const inner = sites.find(
    (row) => row.via === site.id && siteCameraArm.engage(turntable, row, DEFAULT_CAMERA_TUNING),
  );
  if (inner !== undefined) return { arm: 'site', pose: sitePoseFromBodyArm(turntable, inner) };
  if (!siteCameraArm.release(camera.pose, site, DEFAULT_CAMERA_TUNING)) return camera;
  const body = benchPoseAboutCentre(benchPoseOfBodyFixed(turntable));
  return engaged(body) ?? { arm: 'body', pose: body };
}

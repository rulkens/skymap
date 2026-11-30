/**
 * The site turntable's gestures, as the app's `steppedSitePose` with the site as data: a drag
 * orbits at the 1:1 ground rate (a pixel spans `rangeM · fovY / heightPx` of the site's extent,
 * or of the range nearer than it),
 * capped by the flat `ORBIT_MAX_RAD_PER_PX`; a zoom scales the range about the site. A pan drag,
 * on a site with a pan radius, slides the pivot in the screen plane instead (the app's turntable has
 * none: every drag orbits): a pixel spans `rangeM · fovY / heightPx`, so the scene follows the
 * pointer in both directions at any elevation, as the body arm's pan does.
 */

import type { InputStep } from '../../../../../../shared/src/@types/camera/input/InputStep';
import type { Vec2 } from '../../../../../../shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../shared/src/@types/math/Vec3';
import { ORBIT_MAX_RAD_PER_PX } from '../../../../../../../src/services/engine/camera/input/utils/orbitRadPerPixel';
import { spentZoomFactor } from '../../../../../../../src/services/engine/camera/input/utils/spentZoomFactor';
import { dot3 } from '../../../../../../../src/utils/math/dot3';
import { wrapRad } from '../../../../../../../src/utils/math/wrapRad';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { clampedSitePose } from './clampedSitePose';
import { sitePivotOf } from './sitePivotOf';
import { sitePoseToBodyArm } from './sitePoseToBodyArm';

export function steppedSitePose(
  pose: BenchSitePose,
  input: InputStep,
  site: SiteFrame,
  viewportPx: Readonly<Vec2>,
  fovYRad: number,
): BenchSitePose {
  if (input.kind === 'drag' && input.mode === 'pan' && site.panRadiusM !== undefined) {
    const k = (fovYRad / viewportPx[1]) * pose.rangeM;
    const [dx, dy] = [input.endPx[0] - input.startPx[0], input.endPx[1] - input.startPx[1]];
    const b = sitePoseToBodyArm(pose, site).basisLocal;
    // The pivot moves against the pointer (screen y runs down), read along the pivot's frame.
    const move = [0, 1, 2].map((i) => (b[3 + i]! * dy - b[i]! * dx) * k) as Vec3;
    const { frame } = sitePivotOf(site, pose.panM);
    const [e, n, u] = pose.panM ?? [0, 0, 0];
    return clampedSitePose(
      {
        ...pose,
        panM: [
          e + dot3(move, frame.east),
          n + dot3(move, frame.north),
          u + dot3(move, frame.localUp),
        ],
      },
      site,
    );
  }
  if (input.kind === 'drag') {
    // Inside the extent what is orbited stands a range off, or a drag would crawl at the chromatin.
    const gain = Math.min(
      ORBIT_MAX_RAD_PER_PX,
      (fovYRad / viewportPx[1]) * Math.max(1, pose.rangeM / site.extentM),
    );
    return clampedSitePose(
      {
        ...pose,
        headingRad: wrapRad(pose.headingRad + (input.endPx[0] - input.startPx[0]) * gain),
        elevationRad: pose.elevationRad + (input.endPx[1] - input.startPx[1]) * gain,
      },
      site,
    );
  }
  if (input.kind === 'zoom') {
    const zoomed = clampedSitePose(
      { ...pose, rangeM: pose.rangeM * spentZoomFactor(input.factor) },
      site,
    );
    // A notch the floors eat whole is a declined input: the same object, as the app's replay reads it.
    return zoomed.rangeM === pose.rangeM && zoomed.elevationRad === pose.elevationRad
      ? pose
      : zoomed;
  }
  return pose;
}

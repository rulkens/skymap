import type { Vec3 } from '../../../../../../shared/src/@types/math/Vec3';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';

/** A pose's pan held to the site: the pivot no deeper than the retina's outer edge nor above the
 * surface (up is measured from the point, which lies `depthM` under it), then inside the pan
 * sphere, scaled by the release `freedom`. Undefined when the pose has no pan. */
export function clampedPan(
  pose: BenchSitePose,
  site: SiteFrame,
  freedom: number,
): Vec3 | undefined {
  const pan = pose.panM;
  if (pan === undefined) return undefined;
  const up = Math.min(site.depthM ?? 0, Math.max(-(site.outerEdgeDepthM ?? 0), pan[2]));
  const limitM = (site.panRadiusM ?? 0) * freedom;
  const lenM = Math.hypot(pan[0], pan[1], up);
  const k = lenM <= limitM ? 1 : limitM / lenM;
  return [pan[0] * k, pan[1] * k, up * k];
}

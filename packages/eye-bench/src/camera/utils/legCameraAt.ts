import { lerp } from '../../../../shared/src/utils/math/lerp';
import { lerpVec3 } from '../../../../shared/src/utils/math/lerpVec3';
import { wrapRad } from '../../../../../src/utils/math/wrapRad';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';

const DEG = Math.PI / 180;
const NO_PAN = [0, 0] as const;

/** The camera `t` (0..1, eased) of the way along a leg, in the leg's arm. Distances move
 * geometrically, so a dolly spends the same time per halving at 60 mm as at 3; angles turn the
 * short way. */
export function legCameraAt(leg: FlightLeg, t: number): BenchCamera {
  if (leg.arm === 'body') {
    const { from, to } = leg;
    const turnDeg = wrapRad((to.yawDeg - from.yawDeg) * DEG) / DEG;
    return {
      arm: 'body',
      pose: {
        yawDeg: from.yawDeg + turnDeg * t,
        pitchDeg: from.pitchDeg + (to.pitchDeg - from.pitchDeg) * t,
        distMm: from.distMm * (to.distMm / from.distMm) ** t,
        panMm: lerpVec3(from.panMm, to.panMm, t),
      },
    };
  }
  const { from, to } = leg;
  const [fromPan, toPan] = [from.panM ?? NO_PAN, to.panM ?? NO_PAN];
  return {
    arm: 'site',
    pose: {
      siteId: to.siteId,
      headingRad: from.headingRad + wrapRad(to.headingRad - from.headingRad) * t,
      elevationRad: from.elevationRad + (to.elevationRad - from.elevationRad) * t,
      rangeM: from.rangeM * (to.rangeM / from.rangeM) ** t,
      panM: [lerp(fromPan[0], toPan[0], t), lerp(fromPan[1], toPan[1], t)],
    },
  };
}

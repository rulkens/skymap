import { lerpVec3 } from '../../../../shared/src/utils/math/lerpVec3';
import { wrapRad } from '../../../../../src/utils/math/wrapRad';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';

const DEG = Math.PI / 180;

/** The camera `t` (0..1) of the way along a leg. Distances move geometrically, so a dolly spends
 * the same time per halving at 60 mm as at 3; angles turn the short way. */
export function legCameraAt({ from, to }: FlightLeg, t: number): BenchCamera {
  const turned = (a: number, b: number): number => a + (wrapRad((b - a) * DEG) / DEG) * t;
  return {
    arm: 'body',
    pose: {
      yawDeg: turned(from.yawDeg, to.yawDeg),
      pitchDeg: from.pitchDeg + (to.pitchDeg - from.pitchDeg) * t,
      rollDeg: turned(from.rollDeg, to.rollDeg),
      distMm: from.distMm * (to.distMm / from.distMm) ** t,
      panMm: lerpVec3(from.panMm, to.panMm, t),
    },
  };
}

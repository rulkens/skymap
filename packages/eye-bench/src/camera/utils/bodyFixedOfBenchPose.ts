import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { cross3 } from '../../../../shared/src/utils/math/cross3';
import { normalize3 } from '../../../../shared/src/utils/math/normalize3';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { Mat3 } from '../../../../../src/@types/math/Mat3';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import { EYE_BODY_ID } from '../data/eyeBodyId.constant';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;
const SCREEN_UP: Vec3 = [0, 1, 0];

/** The body arm's orbit as the app's body pose: anchored at the orbit target (the pan, from the
 * eye centre), looking at it, +y up turned by the roll. The pitch limit keeps +y off the view axis. */
export function bodyFixedOfBenchPose(pose: BenchPose): BodyFixedPose {
  const yaw = pose.yawDeg * DEG;
  const pitch = pose.pitchDeg * DEG;
  const dir: Vec3 = [
    Math.cos(pitch) * Math.sin(yaw),
    Math.sin(pitch),
    Math.cos(pitch) * Math.cos(yaw),
  ];
  const forward: Vec3 = [-dir[0], -dir[1], -dir[2]];
  const level = normalize3(cross3(forward, SCREEN_UP));
  const plumb = cross3(level, forward);
  const [c, s] = [Math.cos(pose.rollDeg * DEG), Math.sin(pose.rollDeg * DEG)];
  const right = [0, 1, 2].map((i) => c * level[i]! + s * plumb[i]!);
  const up = [0, 1, 2].map((i) => c * plumb[i]! - s * level[i]!);
  const distM = pose.distMm / MM_PER_M;
  return {
    bodyId: EYE_BODY_ID,
    anchorLocalM: [pose.panMm[0] / MM_PER_M, pose.panMm[1] / MM_PER_M, pose.panMm[2] / MM_PER_M],
    eyeRelAnchorM: [dir[0] * distM, dir[1] * distM, dir[2] * distM],
    basisLocal: [...right, ...up, ...forward] as Mat3,
  };
}

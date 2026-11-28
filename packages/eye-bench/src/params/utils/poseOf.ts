import type { BenchPose } from '../../../@types/camera/BenchPose';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** The camera rows as the pose the renderer's view maths takes. */
export function poseOf(values: ParamValues): BenchPose {
  return {
    yawDeg: values.yawDeg as number,
    pitchDeg: values.pitchDeg as number,
    rollDeg: values.rollDeg as number,
    distMm: values.distMm as number,
    panMm: [values.targetXMm as number, values.targetYMm as number, values.targetZMm as number],
  };
}

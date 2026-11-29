import type { CutPose } from '../../../@types/cut/CutPose';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** Where the Cut rows put the cut: the position counts from the eye centre along the axis, and the
 * half past it is removed (the half before it when flipped); null when off. */
export function cutPoseOf(values: ParamValues): CutPose | null {
  const axis = ['x', 'y', 'z'].indexOf(values.cutAxis as string);
  if (axis < 0) return null;
  const sign = values.cutFlip === true ? -1 : 1;
  const normal = [0, 1, 2].map((other) => (other === axis ? sign : 0));
  return {
    normal: [normal[0]!, normal[1]!, normal[2]!],
    offsetMm: sign * (values.cutMm as number),
  };
}

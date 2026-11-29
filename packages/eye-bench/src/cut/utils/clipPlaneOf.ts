import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { CutPose } from '../../../@types/cut/CutPose';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';

/** The renderer's cut plane for a pose, its offset moved from the eye centre to the frame's origin;
 * all zero for no cut. */
export function clipPlaneOf(pose: CutPose | null): NonNullable<EyeDrawFlags['clipPlane']> {
  if (pose === null) return [0, 0, 0, 0];
  const [x, y, z] = pose.normal;
  return [
    x,
    y,
    z,
    pose.offsetMm + x * EYE_CENTRE_MM[0] + y * EYE_CENTRE_MM[1] + z * EYE_CENTRE_MM[2],
  ];
}

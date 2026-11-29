import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { CutPose } from '../../../@types/cut/CutPose';
import type { BenchSceneFrame } from '../../../@types/scene/BenchSceneFrame';

/** The renderer's cut plane for a pose, its offset moved from the scene's centre (the eye centre,
 * the cell's nucleus) to the frame's origin; all zero for no cut. */
export function clipPlaneOf(
  pose: CutPose | null,
  centre: BenchSceneFrame['centre'],
): NonNullable<EyeDrawFlags['clipPlane']> {
  if (pose === null) return [0, 0, 0, 0];
  const [x, y, z] = pose.normal;
  return [x, y, z, pose.offsetMm + x * centre[0] + y * centre[1] + z * centre[2]];
}

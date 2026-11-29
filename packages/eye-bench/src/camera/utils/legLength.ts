import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { dot3 } from '../../../../../src/utils/math/dot3';
import { sameView } from '../arms/utils/sameView';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';

/** How much a leg changes the picture: e-folds of distance plus radians turned, which a viewer
 * weighs about alike (a 3 % notch against 1.7°), plus the slide of what is looked at across the
 * view, in distances. Both ends' distances are to the end's target, so a leg that only moves the
 * target along the view axis (the camera re-spelled round another point) adds no zoom. Zero for a
 * leg whose ends show the same picture, so it takes no time. */
export function legLength({ from, to }: FlightLeg): number {
  const [a, b] = [bodyFixedOfBenchPose(from), bodyFixedOfBenchPose(to)];
  if (sameView(a, b)) return 0;
  const trace = a.basisLocal.reduce((sum, x, i) => sum + x * b.basisLocal[i]!, 0);
  const turnRad = Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2)));
  const eye = bodyFixedEyeM(a);
  const target = b.anchorLocalM;
  const fromM = Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]);
  const f = [b.basisLocal[6], b.basisLocal[7], b.basisLocal[8]] as const;
  const moved = [0, 1, 2].map((i) => b.anchorLocalM[i]! - a.anchorLocalM[i]!);
  const along = dot3(moved as [number, number, number], f);
  const slideM = Math.hypot(...moved.map((m, i) => m - along * f[i]!));
  const toM = Math.hypot(...b.eyeRelAnchorM);
  return Math.abs(Math.log(toM / fromM)) + turnRad + slideM / toM;
}

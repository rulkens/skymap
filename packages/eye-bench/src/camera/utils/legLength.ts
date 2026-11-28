import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import { sameView } from '../arms/utils/sameView';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';

/** How much a leg changes the picture: e-folds of distance plus radians turned, which a viewer
 * weighs about alike (a 3 % notch against 1.7°). Zero for a leg whose ends show the same picture
 * (the same camera spelled round another target), so it takes no time. */
export function legLength({ from, to }: FlightLeg): number {
  const [a, b] = [bodyFixedOfBenchPose(from), bodyFixedOfBenchPose(to)];
  if (sameView(a, b)) return 0;
  const trace = a.basisLocal.reduce((sum, x, i) => sum + x * b.basisLocal[i]!, 0);
  const turnRad = Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2)));
  return Math.abs(Math.log(to.distMm / from.distMm)) + turnRad;
}

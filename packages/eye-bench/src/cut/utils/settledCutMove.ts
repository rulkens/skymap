import type { CutMove } from '../../../@types/cut/CutMove';
import type { CutPose } from '../../../@types/cut/CutPose';
import { BENCH_CUT_REACH_MM } from '../../data/eyeBench.constants';

const PARKED: CutPose = { normal: [1, 0, 0], offsetMm: BENCH_CUT_REACH_MM };

/** A move already at `target`: the first frame from a link shows the link's cut, with no move in. */
export function settledCutMove(target: CutPose | null): CutMove {
  const pose = target ?? PARKED;
  return {
    from: pose,
    to: pose,
    on: target !== null,
    elapsedMs: 0,
    durationMs: 0,
    sinceChangeMs: Infinity,
  };
}

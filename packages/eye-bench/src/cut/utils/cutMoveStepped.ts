import { dot3 } from '../../../../../src/utils/math/dot3';
import type { CutMove } from '../../../@types/cut/CutMove';
import type { CutPose } from '../../../@types/cut/CutPose';
import { BENCH_CUT_REACH_MM, GLOBE_RADIUS_MM } from '../../data/eyeBench.constants';
import { CUT_MOVE_MAX_MS, CUT_MOVE_MS_PER_MM, CUT_STREAM_MS } from '../data/cutMove.constants';
import { shownCutPose } from './shownCutPose';

/** The frame loop's step of the shown cut toward the Cut rows' `target` (null: no cut). A new target
 * starts a move from the plane as last shown, timed by how far the plane travels; a cut coming on
 * sweeps in from outside the globe along its normal, one going off sweeps back out. A position
 * change hard on the last one (a drag, a held key) keeps the move's clock and swaps its end, so a
 * drag follows the pointer. `animate` false (reduced motion) lands every change at once. */
export function cutMoveStepped(
  move: CutMove,
  target: CutPose | null,
  dtMs: number,
  animate: boolean,
): CutMove {
  const elapsedMs = move.elapsedMs + dtMs;
  const sinceChangeMs = move.sinceChangeMs + dtMs;
  const sameNormal =
    target !== null && move.on && target.normal.every((c, i) => c === move.to.normal[i]);
  const unchanged = target === null ? !move.on : sameNormal && target.offsetMm === move.to.offsetMm;
  if (unchanged) return { ...move, elapsedMs, sinceChangeMs };
  if (sameNormal && sinceChangeMs < CUT_STREAM_MS) {
    return { ...move, to: target, elapsedMs, sinceChangeMs: 0 };
  }
  const outside = (normal: CutPose['normal']): CutPose => ({
    normal,
    offsetMm: BENCH_CUT_REACH_MM,
  });
  const from = shownCutPose(move) ?? outside((target ?? move.to).normal);
  const to = target ?? outside(from.normal);
  const travelMm =
    Math.acos(Math.min(1, Math.max(-1, dot3(from.normal, to.normal)))) * GLOBE_RADIUS_MM +
    Math.abs(to.offsetMm - from.offsetMm);
  const durationMs = animate ? Math.min(CUT_MOVE_MAX_MS, travelMm * CUT_MOVE_MS_PER_MM) : 0;
  return { from, to, on: target !== null, elapsedMs: dtMs, durationMs, sinceChangeMs: 0 };
}

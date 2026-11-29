import { lerp } from '../../../../shared/src/utils/math/lerp';
import { smootherstep } from '../../../../../src/utils/math/smootherstep';
import type { CutMove } from '../../../@types/cut/CutMove';
import type { CutPose } from '../../../@types/cut/CutPose';
import { slerpUnit3 } from '../../utils/math/slerpUnit3';

/** The cut a move shows now: the normal turns along the shorter arc while the offset slides, both on
 * one ease; at the end exactly its target, or no cut when it went off. */
export function shownCutPose({ from, to, on, elapsedMs, durationMs }: CutMove): CutPose | null {
  if (elapsedMs >= durationMs) return on ? to : null;
  const u = smootherstep(elapsedMs / durationMs);
  return {
    normal: slerpUnit3(from.normal, to.normal, u),
    offsetMm: lerp(from.offsetMm, to.offsetMm, u),
  };
}

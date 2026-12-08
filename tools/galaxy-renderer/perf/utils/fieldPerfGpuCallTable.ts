import type { FieldPerfRow } from '../../@types/perf/FieldPerfRow';
import type { GpuCallsPerFrame } from '../../@types/perf/GpuCallsPerFrame';
import { COMPUTE_KEY_PREFIX } from '../computeKeyPrefix';

function computePassesPerFrame(calls: GpuCallsPerFrame): number {
  return Object.entries(calls)
    .filter(([key]) => key.startsWith(COMPUTE_KEY_PREFIX))
    .reduce((sum, [, perFrame]) => sum + perFrame, 0);
}

/**
 * `console.table` rows of GPU work per frame. Expected: no compute pass (one
 * means a keyed stage re-ran) and one submit.
 */
export function fieldPerfGpuCallTable(
  rows: readonly FieldPerfRow[],
): Record<string, string | number>[] {
  return rows.map(({ pose, counts: { rest, moving } }) => ({
    pose,
    'compute/frame rest': computePassesPerFrame(rest),
    'compute/frame moving': computePassesPerFrame(moving),
    'submit/frame rest': rest.submit ?? 0,
    'submit/frame moving': moving.submit ?? 0,
    'compute labels': Object.keys({ ...rest, ...moving })
      .filter((key) => key.startsWith(COMPUTE_KEY_PREFIX))
      .join(' '),
  }));
}

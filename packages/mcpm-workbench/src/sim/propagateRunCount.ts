import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';
import { QUIRK_DISPATCH_TRUNCATION } from './quirkDispatchTruncation.constant';

const ROWS_PER_SLICE =
  PROPAGATE_DISPATCH.x * PROPAGATE_DISPATCH.y * PROPAGATE_DISPATCH.invocationsPerGroup;

/**
 * Rows propagate runs: [0, n). Whole 100,000-row slices under QUIRK_DISPATCH_TRUNCATION, else every item.
 * createMcpmHarness enforces items >= 100_000 before any GPU work, so the result is never 0.
 */
export function propagateRunCount(items: number): number {
  const slices = QUIRK_DISPATCH_TRUNCATION
    ? Math.floor(items / ROWS_PER_SLICE)
    : Math.ceil(items / ROWS_PER_SLICE);
  return slices * ROWS_PER_SLICE;
}

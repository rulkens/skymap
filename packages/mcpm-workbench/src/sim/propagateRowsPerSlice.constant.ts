import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';

// Rows one z-slice of the propagate dispatch covers (10 × 10 groups of 1000): 100,000.
export const PROPAGATE_ROWS_PER_SLICE =
  PROPAGATE_DISPATCH.x * PROPAGATE_DISPATCH.y * PROPAGATE_DISPATCH.invocationsPerGroup;

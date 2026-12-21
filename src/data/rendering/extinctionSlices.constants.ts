/**
 * The extinction row's fixed slice layout, hand-mirrored in `lib/extinction.wesl` (pinned by
 * extinction.parity.test.ts). 14 slices fill `.xyz` and the low half of `.w`, one byte each.
 */

const FIRST_EDGE_PC = 1;
const LAST_EDGE_PC = 12_500;
const SLICE_COUNT = 14;

export const EXTINCTION_SLICE_EDGES_PC: readonly number[] = Array.from(
  { length: SLICE_COUNT },
  (_, slice) => FIRST_EDGE_PC * (LAST_EDGE_PC / FIRST_EDGE_PC) ** (slice / (SLICE_COUNT - 1)),
);

// τ_V at the top code of a log1p scale, which spends the codes where thin dust is.
export const EXTINCTION_TAU_MAX_SLICE = 12;
export const EXTINCTION_TAU_MAX_COLUMN = 30;

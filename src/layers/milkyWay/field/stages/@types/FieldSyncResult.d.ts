import type { FieldRebuilt } from './FieldRebuilt';

/** One planner pass over the field: whether anything is still compiling or baking, and what its stage rows rebuilt. */
export type FieldSyncResult = {
  readonly pending: boolean;
  readonly rebuilt: FieldRebuilt;
};

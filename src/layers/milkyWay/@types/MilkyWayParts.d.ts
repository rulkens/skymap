/**
 * MilkyWayParts — what the Milky Way draws this frame, derived from
 * `renderer` by `selectMilkyWayParts`. Exactly one is true.
 */
export type MilkyWayParts = {
  readonly cloud: boolean;
  readonly field: boolean;
};

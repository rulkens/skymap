/** Undo and redo over whole values. `step` names the gesture that made `now`, or null. */
export type History<T> = {
  readonly past: readonly T[];
  readonly now: T;
  readonly future: readonly T[];
  readonly step: string | null;
};

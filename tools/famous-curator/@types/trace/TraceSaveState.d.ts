export type TraceSaveState = {
  /** A change waits out its delay. */
  readonly waiting: boolean;
  /** Writes asked for and not yet answered. */
  readonly outstanding: number;
  readonly error: string | null;
};

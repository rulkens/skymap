import type { TraceSaveFailure } from './TraceSaveFailure';

export type TraceSaveState = {
  /** A change waits out its delay. */
  readonly waiting: boolean;
  /** Writes asked for and not yet answered. */
  readonly outstanding: number;
  readonly failed: TraceSaveFailure | null;
  /** Each galaxy's file as last read or written, by id. */
  readonly hashes: Readonly<Record<string, string>>;
};

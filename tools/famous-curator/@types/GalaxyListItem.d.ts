import type { TraceStatus } from './trace/TraceStatus';

/** One row of either view's galaxy list. */
export type GalaxyListItem = {
  readonly id: string;
  readonly names: readonly string[];
  /** A heading over the rows that share it; they must be adjacent. */
  readonly group?: string;
  readonly curated?: boolean;
  readonly hasDisk?: boolean;
  readonly diskDeproject?: boolean;
  /** The trace view's: how far the work on it is. */
  readonly status?: TraceStatus;
  readonly hasDust?: boolean;
  readonly hasTrace?: boolean;
  readonly unreadable?: boolean;
};

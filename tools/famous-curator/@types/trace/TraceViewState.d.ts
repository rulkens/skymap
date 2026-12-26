import type { TraceViewSettings } from './TraceViewSettings';

export type TraceViewState = {
  readonly settings: TraceViewSettings;
  /** Everything drawn over the picture is off, and nothing can be edited. */
  readonly hidden: boolean;
  /** The disc drawing is open over the panels. */
  readonly discOpen: boolean;
  /** Bumps to drop both panels' zoom. */
  readonly zoomReset: number;
};

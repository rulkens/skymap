import type { TraceSelection } from './TraceSelection';

export type TraceSelectionState = TraceSelection & {
  /** The curve pointed at, in the image or the list. */
  readonly hover: number | null;
  /** The curve a wheel gesture is widening; its band shows even with widths off. */
  readonly scrolled: number | null;
};

import type { TraceMark } from '../../../@types/galaxyStructure/TraceMark';
import type { TraceDispatch } from './TraceDispatch';
import type { TraceRootState } from './TraceRootState';

/** What the trace view's keys read and do. */
export type TraceSession = {
  readonly getState: () => TraceRootState;
  readonly dispatch: TraceDispatch;
  /** Where the pointer is, which the store does not hold. */
  readonly cursor: () => TraceMark | null;
  /** Ends a drag in hand. */
  readonly release: () => void;
};

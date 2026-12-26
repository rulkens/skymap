import type { TraceStatus } from './TraceStatus';

/** One row of the trace view's galaxy list. */
export type TraceSubjectEntry = {
  readonly id: string;
  readonly name: string;
  /** `famous`: the curator's recipe and photo. `dust`: a galaxy-dust database row. */
  readonly kind: 'famous' | 'dust';
  readonly status: TraceStatus;
  readonly hasDust: boolean;
  readonly hasTrace: boolean;
  /** Why its annotation file cannot be read; then nothing is edited or written over it. */
  readonly annotationError?: string;
};
